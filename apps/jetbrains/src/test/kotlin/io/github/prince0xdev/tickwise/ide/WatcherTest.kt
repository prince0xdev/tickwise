package io.github.prince0xdev.tickwise.ide

import com.intellij.openapi.application.runWriteAction
import com.intellij.openapi.command.WriteCommandAction
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.testFramework.HeavyPlatformTestCase
import com.intellij.testFramework.PlatformTestUtil
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.editor.Editor
import com.intellij.testFramework.EditorTestUtil
import com.intellij.execution.testframework.sm.runner.SMTRunnerEventsListener
import com.intellij.execution.testframework.sm.runner.SMTestProxy
import com.intellij.task.ProjectTask
import com.intellij.task.ProjectTaskContext
import com.intellij.task.ProjectTaskListener
import com.intellij.task.ProjectTaskManager
import com.intellij.task.ProjectTaskState
import com.sun.net.httpserver.HttpServer
import io.github.prince0xdev.tickwise.core.*
import java.net.InetSocketAddress
import java.nio.file.Files
import java.nio.file.Path

/** Types in a real IDE editor, against a tiny server that always fails. */
class WatcherTest : HeavyPlatformTestCase() {
    private lateinit var server: HttpServer
    private val tickwise get() = Tickwise.get()

    override fun setUp() {
        super.setUp()
        // Masking settings are unavailable: nothing may leave, and the queue keeps everything.
        server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0).apply {
            createContext("/") { call -> if (call.requestURI.path.endsWith("/heartbeats/batch")) sent = true; call.sendResponseHeaders(503, -1); call.close() }
            start()
        }
        val address = "http://127.0.0.1:${server.address.port}"
        Keys.write(address, "tw_test")
        Settings.get().server = address
        tickwise.setPaused(false)
        tickwise.reconnect()
        waitFor { tickwise.measuring }
        tickwise.queue.remove(tickwise.queue.entries().map { it.beat.id }.toSet())
    }
    private var sent = false

    override fun tearDown() { try { server.stop(0); Settings.get().server = ""; tickwise.reconnect() } finally { super.tearDown() } }

    private fun waitFor(condition: () -> Boolean) = PlatformTestUtil.waitWithEventsDispatching("nothing arrived", condition, 10)
    private fun open(name: String, text: String): Pair<Path, Editor> {
        val path = Files.createDirectories(Path.of(project.basePath!!).resolve("src")).resolve(name)
        Files.writeString(path, text)
        val file = LocalFileSystem.getInstance().refreshAndFindFileByNioFile(path)!!
        FileEditorManager.getInstance(project).openFile(file, true)
        return path to FileEditorManager.getInstance(project).selectedTextEditor!!
    }
    private fun save(editor: Editor): Beat {
        val before = tickwise.queue.size
        FileDocumentManager.getInstance().saveDocument(editor.document)
        waitFor { tickwise.queue.size > before && tickwise.queue.entries().last().beat.isWrite }
        return tickwise.queue.entries().last().beat
    }

    fun testCompteLesFrappesPuisLeCollage() {
        val (path, editor) = open("Panier.php", "<?php\n\n\n\n")
        waitFor { tickwise.queue.size == 1 } // Opening a file counts.
        editor.caretModel.moveToOffset(6)
        "abc".forEach { EditorTestUtil.performTypingAction(editor, it) }
        save(editor).let {
            assertEquals("src/Panier.php", it.entity)
            assertEquals("PHP", it.language)
            assertEquals(Path.of(project.basePath!!).fileName.toString(), it.project)
            assertEquals(1 to 0, it.human to it.unknown)
        }
        WriteCommandAction.runWriteCommandAction(project) { editor.document.insertString(editor.document.textLength, "if (\$total) {\n  payer(\$total);\n}\n") }
        save(editor).let { assertEquals(0, it.human); assertTrue(it.unknown >= 3) }
        // Formatting changes several places at once: it isn't typing.
        WriteCommandAction.runWriteCommandAction(project) { editor.document.insertString(0, " "); editor.document.insertString(8, "\t") }
        save(editor).let { assertEquals(0 to 2, it.human to it.unknown) }
        assertFalse(GSON.toJson(tickwise.queue.entries().map { it.beat }).let { "payer" in it || path.parent.parent.toString() in it })
        assertFalse("nothing leaves without the masking settings", sent)
    }

    fun testUneReecritureExterneEstInconnue() {
        val (path, editor) = open("agent.py", "a = 1\n")
        waitFor { tickwise.queue.size == 1 }
        Files.writeString(path, "a = 1\nb = 2\nc = 3\n")
        LocalFileSystem.getInstance().refreshAndFindFileByNioFile(path)!!.refresh(false, false)
        FileDocumentManager.getInstance().reloadFromDisk(editor.document)
        EditorTestUtil.performTypingAction(editor, 'x')
        save(editor).let { assertEquals(1, it.human); assertTrue(it.unknown >= 2) }
    }

    fun testBuildsAndTestsCount() {
        open("Build.kt", "val a = 1\n")
        waitFor { tickwise.queue.size == 1 }
        val context = ProjectTaskContext()
        fun categories() = tickwise.queue.entries().map { it.beat.category }
        project.messageBus.syncPublisher(ProjectTaskListener.TOPIC).started(context)
        waitFor { tickwise.queue.size == 2 }
        project.messageBus.syncPublisher(ProjectTaskListener.TOPIC).finished(object : ProjectTaskManager.Result {
            override fun getContext() = context
            override fun isAborted() = false
            override fun hasErrors() = false
            override fun anyTaskMatches(predicate: java.util.function.BiPredicate<in ProjectTask, in ProjectTaskState>) = false
        })
        waitFor { tickwise.queue.size == 3 }
        val root = SMTestProxy.SMRootTestProxy().apply { presentation = "SECRET_NAME" }
        project.messageBus.syncPublisher(SMTRunnerEventsListener.TEST_STATUS).onTestingStarted(root)
        waitFor { tickwise.queue.size == 4 }
        project.messageBus.syncPublisher(SMTRunnerEventsListener.TEST_STATUS).onTestingFinished(root)
        waitFor { tickwise.queue.size == 5 }
        assertEquals(listOf("coding", "building", "coding", "running_tests", "coding"), categories())
        assertEquals(setOf("src/Build.kt"), tickwise.queue.entries().map { it.beat.entity }.toSet())
        assertFalse("SECRET_NAME" in GSON.toJson(tickwise.queue.entries()))
    }

    fun testEnPauseRienNEstCompte() {
        tickwise.setPaused(true)
        val (_, editor) = open("pause.md", "x\n")
        EditorTestUtil.performTypingAction(editor, 'y')
        runWriteAction { FileDocumentManager.getInstance().saveDocument(editor.document) }
        PlatformTestUtil.dispatchAllEventsInIdeEventQueue()
        assertEquals(0, tickwise.queue.size)
        tickwise.setPaused(false)
    }

    fun testLaFenetreDonneLEtat() {
        assertEquals("[\"today\",\"project\",\"agents\",\"goals\",\"rhythm\",\"languages\"]", tickwise.state()["layout"].asJsonObject["order"].toString())
        waitFor { tickwise.status() == "error" }
        assertTrue(tickwise.log().contains("envois"))
        assertFalse(tickwise.state().toString().contains("tw_test"))
    }
}
