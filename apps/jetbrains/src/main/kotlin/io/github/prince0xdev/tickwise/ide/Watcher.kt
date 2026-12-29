package io.github.prince0xdev.tickwise.ide

import com.intellij.openapi.application.ApplicationActivationListener
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.command.CommandEvent
import com.intellij.openapi.command.CommandListener
import com.intellij.openapi.command.CommandProcessor
import com.intellij.openapi.command.undo.UndoManager
import com.intellij.openapi.editor.Document
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.editor.EditorFactory
import com.intellij.openapi.editor.event.CaretEvent
import com.intellij.openapi.editor.event.CaretListener
import com.intellij.openapi.editor.event.DocumentEvent
import com.intellij.openapi.editor.event.DocumentListener
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.fileEditor.FileDocumentManagerListener
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.fileTypes.LanguageFileType
import com.intellij.openapi.fileTypes.PlainTextLanguage
import com.intellij.openapi.project.Project
import com.intellij.openapi.project.ProjectManager
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.openapi.wm.IdeFrame
import com.intellij.util.concurrency.AppExecutorUtil
import com.intellij.xdebugger.XDebuggerManager
import io.github.prince0xdev.tickwise.core.*
import java.nio.file.Path
import java.util.concurrent.ConcurrentHashMap

/** Watches activity in the editors. The text of a change is classified right away, then forgotten. */
class Watcher(private val tickwise: Tickwise) {
    private val tracker = Tracker()
    private val lines = LineCounter()
    private val work = AppExecutorUtil.createBoundedApplicationPoolExecutor("Tickwise mesure", 1)
    private val reloading = ConcurrentHashMap.newKeySet<Document>()
    /** Changes from one command go together: formatting isn't typing. */
    private val pending = LinkedHashMap<Document, MutableList<Change>>()
    @Volatile private var last: Activity? = null
    @Volatile private var wasMeasuring = false

    init {
        val events = EditorFactory.getInstance().eventMulticaster
        events.addDocumentListener(object : DocumentListener { override fun documentChanged(event: DocumentEvent) = changed(event) }, tickwise)
        events.addCaretListener(object : CaretListener { override fun caretPositionChanged(event: CaretEvent) = touch(event.editor.document, false) }, tickwise)
        ApplicationManager.getApplication().messageBus.connect(tickwise).apply {
            subscribe(CommandListener.TOPIC, object : CommandListener { override fun commandFinished(event: CommandEvent) = flush() })
            subscribe(FileDocumentManagerListener.TOPIC, object : FileDocumentManagerListener {
                override fun beforeDocumentSaving(document: Document) = touch(document, true)
                override fun beforeFileContentReload(file: VirtualFile, document: Document) { reloading += document }
                override fun fileContentReloaded(file: VirtualFile, document: Document) { reloading -= document }
            })
            subscribe(ApplicationActivationListener.TOPIC, object : ApplicationActivationListener { override fun applicationActivated(ideFrame: IdeFrame) { tickwise.wakeUp() } })
        }
    }

    private fun changed(event: DocumentEvent) {
        val document = event.document
        val path = fileOf(document)?.path ?: return
        val change = Change(event.newFragment.toString(), event.oldFragment.count { it == '\n' }, document.getLineNumber(event.offset))
        when {
            undoing() -> return
            // Another program rewrote the file, or a tool changed it without a command.
            document in reloading || CommandProcessor.getInstance().currentCommand == null -> lines.add(path, listOf(change), external = true)
            else -> synchronized(pending) { pending.getOrPut(document) { ArrayList() } += change }
        }
    }

    private fun flush() {
        val done = synchronized(pending) { if (pending.isEmpty()) return; LinkedHashMap(pending).also { pending.clear() } }
        for ((document, changes) in done) {
            lines.add(fileOf(document)?.path ?: continue, changes)
            touch(document, false)
        }
    }

    private fun undoing() = UndoManager.getGlobalInstance().isUndoOrRedoInProgress || ProjectManager.getInstance().openProjects.any { !it.isDisposed && UndoManager.getInstance(it).isUndoOrRedoInProgress }
    private fun fileOf(document: Document) = FileDocumentManager.getInstance().getFile(document)?.takeIf { it.isValid && it.isInLocalFileSystem }

    /** Nothing counts if the IDE isn't in front of you, or if this isn't the file you're looking at. */
    private fun touch(document: Document, isWrite: Boolean) {
        val file = fileOf(document) ?: return
        val now = System.currentTimeMillis() / 1000.0
        val measuring = tickwise.measuring
        if (measuring && !wasMeasuring) tracker.reset()
        wasMeasuring = measuring
        if (!measuring || !tracker.isDue(file.path, isWrite, now)) return
        val application = ApplicationManager.getApplication()
        if (!application.isDispatchThread) { application.invokeLater { touch(document, isWrite) }; return }
        if (!application.isActive && !application.isUnitTestMode) return
        val (project, editor) = ProjectManager.getInstance().openProjects.firstNotNullOfOrNull { project ->
            if (project.isDisposed) null else FileEditorManager.getInstance(project).selectedTextEditor?.takeIf { it.document === document }?.let { project to it }
        } ?: return
        capture(project, editor, file, isWrite, now)
    }

    private fun capture(project: Project, editor: Editor, file: VirtualFile, isWrite: Boolean, now: Double) {
        val caret = editor.caretModel.logicalPosition
        val language = (file.fileType as? LanguageFileType)?.language
        val ideName = if (language == PlainTextLanguage.INSTANCE) t("Texte") else language?.displayName?.takeUnless { it.contains("textmate", ignoreCase = true) }
        val debugging = XDebuggerManager.getInstance(project).currentSession != null
        val base = project.basePath; val lineCount = editor.document.lineCount; val path = file.path
        work.execute {
            if (!tracker.isDue(path, isWrite, now)) return@execute
            val git = findGit(Path.of(path).parent)
            val root = git?.root?.toString() ?: base?.takeIf { path.startsWith("$it/") }
            val entity = relativeEntity(path, root)
            val activity = Activity(
                path, entity, root?.let { relativeEntity(it, null) }, git?.branch, languageOf(entity, ideName), categoryOf(entity, debugging),
                Settings.get().machine.trim().ifEmpty { tickwise.machine }.ifEmpty { null }, tickwise.editor, lineCount, caret.line + 1, caret.column + 1, isWrite,
            )
            // When you leave a file, its last lines go with it.
            last?.takeIf { it.path != path }?.let { left ->
                val count = lines.take(left.path)
                if (count.human > 0 || count.unknown > 0) tickwise.queue.add(tracker.record(left.copy(isWrite = false), count, now))
            }
            last = activity
            tickwise.queue.add(tracker.record(activity, lines.take(path), now))
            tickwise.changed()
        }
    }

    /** Switching tabs counts right away, even without touching the file. */
    fun opened(project: Project) { FileEditorManager.getInstance(project).selectedTextEditor?.let { touch(it.document, false) } }
}
