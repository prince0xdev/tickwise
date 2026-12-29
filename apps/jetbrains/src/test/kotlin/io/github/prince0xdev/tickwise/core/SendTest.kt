package io.github.prince0xdev.tickwise.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.nio.file.Files
import java.nio.file.StandardOpenOption

class SendTest {
    @get:Rule val folder = TemporaryFolder()
    private fun entry(id: String, path: String = "/w/a.ts") = Entry(path, Beat(id, "a.ts", "file", 1.0, "coding", "app", null, null, "IDE", null, false, 1, 1, 1, 0, 0))
    private fun answer(beats: List<Beat>) = json("accepted" to beats.size, "results" to beats.map { mapOf("id" to it.id, "status" to "accepted") })

    @Test fun `la file survit a un redemarrage et a une ligne coupee`() {
        val path = folder.root.toPath()
        Queue(path).apply { add(entry("a")); add(entry("b")) }
        // Cut in the middle of an accented letter.
        Files.write(path.resolve("file.jsonl"), "{\"path\":\"/w".toByteArray() + 0xC3.toByte(), StandardOpenOption.APPEND)
        Queue(path).add(entry("c"))
        assertEquals(listOf("a", "b", "c"), Queue(path).entries().map { it.beat.id })
        if (Files.getFileStore(path).supportsFileAttributeView("posix")) assertEquals("rw-------", java.nio.file.attribute.PosixFilePermissions.toString(Files.getPosixFilePermissions(path.resolve("file.jsonl"))))
        Queue(path).remove(setOf("a", "b", "c"))
        assertEquals(0, Queue(path).size)
    }

    @Test fun `la file garde les plus recents`() = assertEquals(listOf("2", "3"), Queue(folder.root.toPath(), 2).apply { repeat(4) { add(entry("$it")) } }.entries().map { it.beat.id })

    @Test fun `envoie par lots, retire les exclus et confirme`() {
        val queue = Queue(folder.root.toPath()); val sizes = ArrayList<Int>()
        repeat(150) { queue.add(entry("$it")) }; queue.add(entry("secret", "/w/secret/a.ts"))
        val sender = Sender(queue, { Privacy(exclude = listOf("secret")) }, { beats -> sizes += beats.size; assertTrue(beats.none { it.id == "secret" }); answer(beats) })
        sender.flush()
        assertEquals(listOf(100, 50), sizes)
        assertEquals("ok" to 0, sender.state to queue.size)
    }

    @Test fun `rien ne part sans les reglages de masquage`() {
        val queue = Queue(folder.root.toPath()).apply { add(entry("a")) }
        val sender = Sender(queue, { throw java.net.ConnectException() }, { throw AssertionError("envoyé") })
        sender.flush()
        assertEquals("offline" to 1, sender.state to queue.size)
    }

    @Test fun `isole l element refuse sans perdre les autres`() {
        val queue = Queue(folder.root.toPath()); val sent = ArrayList<String>()
        listOf("a", "b", "mauvais", "c").forEach { queue.add(entry(it)) }
        Sender(queue, ::Privacy, { beats -> if (beats.any { it.id == "mauvais" }) throw ApiError(422, "non"); sent += beats.map { it.id }; answer(beats) }).flush()
        assertEquals(listOf("a", "b", "c") to 0, sent to queue.size)
    }

    @Test fun `attend de plus en plus longtemps et respecte Retry-After`() {
        val queue = Queue(folder.root.toPath()).apply { add(entry("a")) }
        var now = 0L; var error: Exception = java.net.ConnectException(); var calls = 0
        val sender = Sender(queue, ::Privacy, { calls++; throw error }, now = { now }, random = { 0.5 })
        sender.flush(); assertEquals(5_000L, sender.retryAt)
        sender.flush(); assertEquals(1, calls)
        now = 5_000; sender.flush(); assertEquals(15_000L, sender.retryAt)
        error = ApiError(429, "trop", 600); now = 15_000; sender.flush(); assertEquals(615_000L, sender.retryAt)
        error = ApiError(401, "clé"); sender.flush(force = true); assertEquals("auth", sender.state)
        assertEquals(1, queue.size)
    }

    @Test fun `le client envoie la cle, lit les erreurs et ne suit pas de redirection`() {
        val server = com.sun.net.httpserver.HttpServer.create(java.net.InetSocketAddress("127.0.0.1", 0), 0); val seen = ArrayList<String>()
        fun page(path: String, status: Int, body: String, vararg headers: Pair<String, String>) = server.createContext("/api/v1$path") { call ->
            seen += "$path ${call.requestHeaders.getFirst("X-API-Key")} ${call.requestURI.rawQuery}"; headers.forEach { (name, value) -> call.responseHeaders.add(name, value) }
            call.sendResponseHeaders(status, body.toByteArray().size.toLong()); call.responseBody.use { it.write(body.toByteArray()) }
        }
        page("/ok", 200, "{\"a\":1}"); page("/non", 429, "{\"detail\":\"Doucement\"}", "Retry-After" to "7"); page("/html", 200, "<html>"); page("/ailleurs", 302, "", "Location" to "/api/v1/ok")
        server.start()
        try {
            val client = Client("http://127.0.0.1:${server.address.port}", "tw_x", java.net.http.HttpClient.newHttpClient())
            assertEquals(1.0, client.read("/ok", mapOf("de" to "a b&c", "vide" to null))["a"].number()!!, 0.0)
            assertEquals("/ok tw_x de=a+b%26c", seen.single())
            assertThrows(ApiError::class.java) { client.read("/non") }.let { assertEquals(Triple(429, "Doucement", 7L), Triple(it.status, it.message, it.retryAfterSeconds)) }
            assertThrows(ApiError::class.java) { client.read("/html") }
            assertThrows(ApiError::class.java) { client.read("/ailleurs") }
            assertEquals(1, seen.count { it.startsWith("/ok") })
        } finally { server.stop(0) }
    }

    @Test fun `nettoie l adresse du serveur`() {
        assertEquals("https://tick.example.com", normalizeServer(" tick.example.com/ "))
        assertEquals("http://localhost:8000", normalizeServer("http://localhost:8000/api/v1"))
        listOf("", "https://", "https://ada:mdp@x.fr", "deux mots").forEach { assertNull(it, normalizeServer(it)) }
        assertEquals(listOf(true, false, false), listOf("http://192.168.1.4", "http://localhost:8000", "https://x.fr").map(::isInsecure))
        assertEquals("https://x.fr/appareil?code=ABCD-1234", approvalUrl("https://x.fr/appareil", "ABCD-1234"))
        assertThrows(IllegalArgumentException::class.java) { approvalUrl("file:///etc/passwd", "A") }
    }
}
