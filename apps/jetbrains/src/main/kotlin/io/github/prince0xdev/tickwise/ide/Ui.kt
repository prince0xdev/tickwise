package io.github.prince0xdev.tickwise.ide

import com.intellij.openapi.fileEditor.FileEditor
import com.intellij.openapi.fileEditor.FileEditorManagerEvent
import com.intellij.openapi.fileEditor.FileEditorManagerListener
import com.intellij.openapi.fileEditor.FileEditorPolicy
import com.intellij.openapi.fileEditor.FileEditorProvider
import com.intellij.openapi.fileEditor.FileEditorState
import com.intellij.openapi.fileTypes.ex.FakeFileType
import com.intellij.openapi.project.DumbAware
import com.intellij.openapi.project.Project
import com.intellij.openapi.startup.ProjectActivity
import com.intellij.openapi.util.IconLoader
import com.intellij.openapi.util.UserDataHolderBase
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.openapi.wm.CustomStatusBarWidget
import com.intellij.openapi.wm.StatusBar
import com.intellij.openapi.wm.StatusBarWidget
import com.intellij.openapi.wm.StatusBarWidgetFactory
import com.intellij.openapi.wm.ToolWindow
import com.intellij.openapi.wm.ToolWindowFactory
import com.intellij.openapi.wm.ToolWindowManager
import com.intellij.testFramework.LightVirtualFile
import com.intellij.ui.components.JBLabel
import com.intellij.ui.content.ContentFactory
import com.intellij.util.ui.JBUI
import java.awt.Cursor
import java.awt.event.KeyAdapter
import java.awt.event.KeyEvent
import java.awt.event.MouseAdapter
import java.awt.event.MouseEvent
import java.beans.PropertyChangeListener
import javax.swing.JComponent

val ICON = IconLoader.getIcon("/icons/tickwise.svg", Tickwise::class.java)
const val VIEW = "Tickwise"

class Startup : ProjectActivity { override suspend fun execute(project: Project) { Tickwise.get() } }

class TabListener(private val project: Project) : FileEditorManagerListener { override fun selectionChanged(event: FileEditorManagerEvent) = Tickwise.get().watcher.opened(project) }

class Widgets : ToolWindowFactory, DumbAware {
    override fun createToolWindowContent(project: Project, toolWindow: ToolWindow) {
        val content = ContentFactory.getInstance().createContent(null, null, false)
        content.component = Page(project, false, toolWindow.disposable).component
        toolWindow.contentManager.addContent(content)
    }
}

class BarFactory : StatusBarWidgetFactory {
    override fun getId() = VIEW
    override fun getDisplayName() = "Tickwise"
    override fun createWidget(project: Project): StatusBarWidget = Bar(project)
}

/** Today's time. A click opens the widgets, or the sign-in. */
class Bar(private val project: Project) : CustomStatusBarWidget {
    private val label = JBLabel(ICON).apply {
        border = JBUI.CurrentTheme.StatusBar.Widget.border()
        cursor = Cursor.getPredefinedCursor(Cursor.HAND_CURSOR)
        isFocusable = true
        addMouseListener(object : MouseAdapter() { override fun mouseClicked(event: MouseEvent) = open() })
        addKeyListener(object : KeyAdapter() { override fun keyPressed(event: KeyEvent) { if (event.keyCode == KeyEvent.VK_ENTER || event.keyCode == KeyEvent.VK_SPACE) open() } })
    }
    init { render(); Tickwise.get().onChange(this, ::render) }

    private fun open() { if (Tickwise.get().status() in listOf("setup", "auth")) Commands.run("connect", project) else ToolWindowManager.getInstance(project).getToolWindow(VIEW)?.show() }
    private fun render() {
        label.text = Tickwise.get().barText()
        label.toolTipText = "<html>${com.intellij.openapi.util.text.StringUtil.escapeXmlEntities(Tickwise.get().tooltip()).replace("\n", "<br>")}</html>"
        label.accessibleContext.accessibleName = "Tickwise, ${label.text}"
    }
    override fun ID() = VIEW
    override fun getComponent(): JComponent = label
    override fun install(statusBar: StatusBar) = Unit
    override fun dispose() = Unit
}

/** The full tab. This file only exists in the IDE: it is never saved or measured. */
private object FullType : FakeFileType() {
    override fun getName() = "Tickwise"
    override fun getDescription() = "Tickwise"
    override fun getIcon() = ICON
    override fun isMyFileType(file: VirtualFile) = file is FullFile
}
class FullFile : LightVirtualFile("Tickwise", FullType, "") { init { isWritable = false } }

class FullProvider : FileEditorProvider, DumbAware {
    override fun accept(project: Project, file: VirtualFile) = file is FullFile
    override fun createEditor(project: Project, file: VirtualFile): FileEditor = FullEditor(project, file)
    override fun getEditorTypeId() = "tickwise-full"
    override fun getPolicy() = FileEditorPolicy.HIDE_DEFAULT_EDITOR
}

class FullEditor(project: Project, private val file: VirtualFile) : UserDataHolderBase(), FileEditor {
    private val page = Page(project, true, this)
    override fun getComponent() = page.component
    override fun getPreferredFocusedComponent() = page.component
    override fun getName() = "Tickwise"
    override fun getFile() = file
    override fun setState(state: FileEditorState) = Unit
    override fun isModified() = false
    override fun isValid() = true
    override fun addPropertyChangeListener(listener: PropertyChangeListener) = Unit
    override fun removePropertyChangeListener(listener: PropertyChangeListener) = Unit
    override fun dispose() = Unit
}
