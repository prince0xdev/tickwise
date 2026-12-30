package io.github.prince0xdev.tickwise.core

import com.google.gson.JsonParser
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.nio.file.Files
import java.nio.file.Path

class LinkTest {
    @get:Rule val folder = TemporaryFolder()
    private val server = "https://x.fr"
    private val config = "# mes réglages\nmodel = \"gpt-5.5\" # rapide\n\n[mcp_servers.docs]\ncommand = \"docs\"\n"
    private var before = false
    @Before fun french() { before = Texts.english; Texts.english = false }
    @After fun restore() { Texts.english = before }

    @Test fun `links Claude Code, keeps the rest of the file, then unlinks`() {
        val path = folder.root.toPath().resolve(".claude/settings.json"); val text = "{\"model\":\"x\",\"n\":12345678901234567890,\"env\":{\"MON_OPTION\":\"1\"},\"hooks\":{\"Stop\":[]}}"
        Files.createDirectories(path.parent); Files.writeString(path, text)
        val agent = ClaudeCode(path)
        agent.link(server, "tw_cle")
        val env = JsonParser.parseString(Files.readString(path)).asJsonObject["env"].asJsonObject
        assertEquals("https://x.fr/api/v1/otlp/v1/metrics", env["OTEL_EXPORTER_OTLP_METRICS_ENDPOINT"].asString)
        assertEquals("1", env["MON_OPTION"].asString)
        // No logs, and the key only goes with the measurements.
        assertFalse(env.keySet().any { "_LOG" in it || it == "OTEL_EXPORTER_OTLP_HEADERS" })
        assertTrue(agent.look(server).linked && !agent.look("https://autre").linked)
        agent.unlink()
        assertEquals(JsonParser.parseString(text), JsonParser.parseString(Files.readString(path)))
    }

    @Test fun `leaves an unreadable file alone`() {
        val path = folder.root.toPath().resolve("settings.json")
        for (broken in listOf("{ cassé", "[]", "{} encore", "{\"a\":1} // note")) {
            Files.writeString(path, broken)
            assertThrows(broken, Exception::class.java) { ClaudeCode(path).link(server, "k") }
            assertEquals(broken, Files.readString(path))
        }
    }

    @Test fun `reports another export`() {
        val path = folder.root.toPath().resolve("settings.json")
        Files.writeString(path, "{\"env\":{\"OTEL_EXPORTER_OTLP_ENDPOINT\":\"https://autre\"}}")
        assertTrue(ClaudeCode(path).look(server).warnings.single().contains("https://autre"))
    }

    @Test fun `removes the logs linked by the first version, but not the person's own`() {
        val path = folder.root.toPath().resolve("settings.json")
        fun old(logs: String) = "{\"env\":{\"OTEL_LOGS_EXPORTER\":\"otlp\",\"OTEL_EXPORTER_OTLP_HEADERS\":\"X-API-Key=tw_old\",\"OTEL_EXPORTER_OTLP_LOGS_ENDPOINT\":\"$logs\"}}"
        Files.writeString(path, old("$server/api/v1/otlp/v1/logs"))
        ClaudeCode(path).link(server, "tw_new")
        assertFalse(Regex("tw_old|LOGS").containsMatchIn(Files.readString(path)))
        val own = old("https://mine.example/v1/logs")
        Files.writeString(path, own)
        ClaudeCode(path).apply { link(server, "tw_new"); unlink() }
        assertEquals(JsonParser.parseString(own), JsonParser.parseString(Files.readString(path)))
    }

    @Test fun `finds the folder of a session by the name of its file`() {
        val base = folder.root.toPath().toRealPath(); val id = "62308061-b350-4b5f-9140-0017b30379f7"
        val project = Files.createDirectory(base.resolve("my_app.v2 (x)")); val agent = ClaudeCode(base.resolve("config/settings.json"))
        val names = Files.createDirectories(base.resolve("config/projects/" + base.toString().replace(Regex("[^a-zA-Z0-9]"), "-") + "-my-app-v2--x-"))
        Files.writeString(names.resolve("$id.jsonl"), "SECRET")
        assertTrue(agent.startedIn(project, id))
        assertFalse(agent.startedIn(base, id) || agent.startedIn(project, id.replace('6', '7')) || agent.startedIn(project, "../${names.fileName}/$id"))
    }

    @Test fun `masks the name of a project, and keeps an excluded one`() {
        assertEquals("app", maskProject("/w/app", "app", Privacy()))
        assertEquals("Projet masqué", maskProject("/w/app", "app", Privacy(hideProjects = true)))
        assertEquals(null, maskProject("C:\\acme\\app", "app", Privacy(exclude = listOf("/acme/"))))
    }

    @Test fun `only links the measurements of Codex, never its logs`() {
        val after = Codex.addExport(config, server, "tw_\"cle")
        assertTrue(after.startsWith(config) && after.contains("metrics_exporter = { otlp-http = { endpoint = \"https://x.fr/api/v1/otlp/v1/metrics\", protocol = \"json\", headers = { \"X-API-Key\" = \"tw_\\\"cle\" } } }"))
        assertFalse(Regex("(?m)^\\s*(exporter|trace_exporter|log_user_prompt)").containsMatchIn(after))
        assertEquals(config, Codex.removeExport(after))
        val windows = config.replace("\n", "\r\n")
        assertEquals(windows, Codex.removeExport(Codex.addExport(windows, server, "k")))
    }

    @Test fun `completes an otel table and replaces its old block`() {
        val own = "$config[otel]\nenvironment = \"dev\"\n\n[otel.resource_attributes]\nequipe = \"a\"\n"
        val twice = Codex.addExport(Codex.addExport(own, "https://vieux.fr", "a"), server, "b")
        assertEquals(1, Regex("metrics_exporter").findAll(twice).count())
        assertEquals(own, Codex.removeExport(twice))
        val path = folder.root.toPath().resolve("config.toml"); Files.writeString(path, twice)
        assertTrue(Codex(path).look(server).linked && !Codex(path).look("https://autre").linked)
    }

    @Test fun `refuses rather than damaging the file`() {
        for (text in listOf("[otel]\nmetrics_exporter = \"none\"\n", "otel = { environment = \"dev\" }\n", "cassé = \n", "note = \"\"\"\n[otel]\n\"\"\"\n")) assertThrows(text, Exception::class.java) { Codex.addExport(text, server, "k") }
        assertThrows(Exception::class.java) { Codex.removeExport(Codex.addExport(config, server, "k") + "environment = \"dev\"\n") }
    }

    @Test fun `warns when the logs of Codex go to Tickwise`() {
        val path = folder.root.toPath().resolve("config.toml")
        Files.writeString(path, "[otel]\nexporter = { otlp-http = { endpoint = \"https://x.fr/api/v1/otlp/v1/logs\" } }\n")
        assertTrue(Codex(path).look(server).warnings.single().contains("journaux"))
    }

    @Test fun `only sends Copilot's metrics, and drops what it would inherit`() {
        val env = Copilot.environment(server, "tw_cle", mapOf("HOME" to "/home/ada", "COPILOT_MODEL" to "x", "OTEL_EXPORTER_OTLP_ENDPOINT" to "https://autre", "OTEL_TRACES_EXPORTER" to "otlp", "otel_exporter_otlp_traces_endpoint" to "https://autre", "COPILOT_OTEL_CAPTURE_CONTENT" to "true"))
        assertEquals(listOf("OTEL_EXPORTER_OTLP_METRICS_ENDPOINT"), env.filterValues { "://" in it }.keys.toList())
        assertEquals("https://x.fr/api/v1/otlp/v1/metrics", env["OTEL_EXPORTER_OTLP_METRICS_ENDPOINT"])
        assertEquals(listOf("OTEL_EXPORTER_OTLP_HEADERS"), env.filterValues { "tw_cle" in it }.keys.toList())
        assertEquals("false", env["OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT"])
        assertTrue(env["HOME"] == "/home/ada" && env["COPILOT_MODEL"] == "x" && "OTEL_TRACES_EXPORTER" !in env && "COPILOT_OTEL_CAPTURE_CONTENT" !in env)
    }

    @Test fun `finds Copilot in the PATH, never in a relative folder`() {
        val good = folder.newFolder("bin").toPath().resolve("copilot.cmd"); Files.writeString(good, "x"); good.toFile().setExecutable(true)
        val relative = Path.of("").toAbsolutePath().relativize(good.parent)
        fun find(vararg folders: Any) = Copilot.find(mapOf("PATH" to folders.joinToString(java.io.File.pathSeparator)), windows = true)
        assertEquals(good, find("", folder.root.toPath().resolve("absent"), good.parent))
        assertNull(find("", ".", relative))
        assertNull(Copilot.find(emptyMap()))
        assertEquals(listOf("cmd.exe", "/d", "/c", good.toString()), Copilot.command(good, emptyMap()))
        assertEquals(listOf("/usr/bin/copilot"), Copilot.command(Path.of("/usr/bin/copilot"), emptyMap()))
    }

    @Test fun `the page is not trusted`() {
        assertNull(parseMessage("{\"type\":\"command\",\"command\":\"quit\"}"))
        assertNull(parseMessage("n'importe quoi"))
        assertEquals(PageMessage.Report(7, null), parseMessage("{\"type\":\"report\",\"days\":7,\"project\":\"../../x\"}"))
        assertEquals(listOf("goals") + (WIDGETS - "goals"), cleanLayout(JsonParser.parseString("{\"order\":[\"goals\",\"goals\",\"pirate\"],\"hidden\":\"x\"}"))["order"].list().map { it.asString })
    }

    @Test fun `every sentence has its French, with the same holes`() {
        val used = Files.walk(Path.of(System.getProperty("tickwise.sources", "src/main/kotlin"))).filter { it.toString().endsWith(".kt") }.toList()
            .flatMap { file -> Regex("""\bt\("((?:[^"\\]|\\.)*)"""").findAll(Files.readString(file)).map { it.groupValues[1].replace("\\n", "\n").replace("\\\"", "\"") } }.toSet()
        assertTrue(used.size > 10)
        assertEquals(emptySet<String>() to emptySet<String>(), used - FRENCH.keys to FRENCH.keys - used)
        fun holes(text: String) = Regex("""\{\d}""").findAll(text).map { it.value }.toSortedSet()
        FRENCH.forEach { (english, french) -> assertEquals(english, holes(english), holes(french)) }
        Texts.english = true
        assertEquals("1h\u00a005m", formatDuration(3900.0)); assertEquals("$3.50", formatUsd(3.5))
        Texts.english = false
        assertEquals("1\u00a0h\u00a005", formatDuration(3900.0)); assertTrue(formatUsd(3.5).startsWith("3,50"))
    }
}
