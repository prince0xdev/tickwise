package io.github.prince0xdev.tickwise.ide

import com.intellij.ide.BrowserUtil
import com.intellij.ide.passwordSafe.PasswordSafe
import com.intellij.notification.NotificationGroupManager
import com.intellij.notification.NotificationType
import com.intellij.openapi.actionSystem.ActionUpdateThread
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.application.ApplicationInfo
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.fileTypes.FileTypeManager
import com.intellij.openapi.progress.ProgressIndicator
import com.intellij.openapi.progress.ProgressManager
import com.intellij.openapi.progress.Task
import com.intellij.openapi.project.DumbAwareAction
import com.intellij.openapi.project.Project
import com.intellij.openapi.ui.InputValidatorEx
import com.intellij.openapi.ui.Messages
import com.intellij.testFramework.LightVirtualFile
import io.github.prince0xdev.tickwise.core.*
import java.net.http.HttpTimeoutException

/** Written by Gradle: the IDE has no public call for it that works in every supported version. */
private val VERSION = Tickwise::class.java.getResource("/META-INF/tickwise-version.txt")!!.readText().trim()

object Commands {
    fun run(name: String, project: Project?) {
        val tickwise = Tickwise.get()
        when (name) {
            "connect" -> Connection.connect(project)
            "demo" -> Connection.demo(project)
            "disconnect" -> Connection.disconnect(project)
            "pause" -> tickwise.setPaused(true)
            "resume" -> tickwise.setPaused(false)
            "refresh" -> tickwise.refresh()
            "open" -> project?.let { FileEditorManager.getInstance(it).run { openFile(openFiles.firstOrNull { file -> file is FullFile } ?: FullFile(), true) } }
            "site" -> site("/app", project)
            "goal" -> site("/app/goals", project)
            "journal" -> site("/app/journal", project)
            "assistant" -> site("/app/assistant", project)
            "project" -> site(tickwise.currentProjectId?.let { "/app/projects/$it" } ?: "/app/projects", project)
            "linkAgent" -> linkAgent(project)
            "log" -> show(project, t("Recent uploads.json")) { tickwise.log() }
            "diagnostic" -> show(project, "Diagnostic.md") {
                tickwise.diagnostic(VERSION, ApplicationInfo.getInstance().run { "$fullApplicationName ($build)" })
            }
        }
    }

    private fun site(path: String, project: Project?) { if (Tickwise.get().site.isEmpty()) Connection.connect(project) else BrowserUtil.browse(Tickwise.get().site + path) }

    private fun show(project: Project?, name: String, content: () -> String) = background(project) {
        val text = content()
        ui { project?.let { FileEditorManager.getInstance(it).openFile(LightVirtualFile(name, FileTypeManager.getInstance().getFileTypeByFileName(name), text).apply { isWritable = false }, true) } }
    }

    private fun linkAgent(project: Project?) {
        val agents = listOf(ClaudeCode(), Codex())
        val choice = Messages.showDialog(project, t("Which agent do you want to measure?"), t("Link an agent"), (agents.map { it.name } + listOfNotNull("Copilot CLI".takeIf { project != null }) + Messages.getCancelButton()).toTypedArray(), 0, null)
        val copilot = project != null && choice == agents.size
        val agent = agents.getOrNull(choice)
        if (agent == null && !copilot) return
        val server = Tickwise.get().withKey { server, _ -> server } ?: return Connection.connect(project)
        if (agent == null) { try { CopilotRun.start(project!!, server) } catch (error: Exception) { fail(project, error) }; return }
        try {
            val state = try { agent.look(server) } catch (error: Exception) { throw IllegalStateException(t("{0} can’t be read, so nothing was changed. {1}", agent.path, describe(error))) }
            if (state.linked) {
                val next = Messages.showDialog(project, t("Settings: {0}", agent.path), t("{0} is already linked to Tickwise.", agent.name), arrayOf(t("Update the key"), t("Unlink"), Messages.getCancelButton()), 0, null)
                if (next == 1) { agent.unlink(); notify(project, t("{0} no longer sends anything to Tickwise. Restart your open sessions.", agent.name)) }
                if (next != 0) return
            } else {
                val detail = (listOf(t("Tickwise will add the OpenTelemetry export to {0}.", agent.path), agent.sends(server), t("Your Tickwise key will be written to this file, readable only by you.")) + state.warnings).joinToString("\n\n")
                if (Messages.showDialog(project, detail, t("Link {0} to Tickwise?", agent.name), arrayOf(t("Link"), Messages.getCancelButton()), 0, null) != 0) return
            }
            Tickwise.get().withKey(agent::link)
            notify(project, t("{0} is linked. Restart your open sessions to measure them.", agent.name))
        } catch (error: Exception) { fail(project, error) }
    }

    fun notify(project: Project?, text: String, type: NotificationType = NotificationType.INFORMATION) = NotificationGroupManager.getInstance().getNotificationGroup("Tickwise").createNotification("Tickwise", text, type).notify(project)
    fun fail(project: Project?, error: Exception) = notify(project, describe(error), NotificationType.ERROR)
    fun ui(action: () -> Unit) = ApplicationManager.getApplication().invokeLater(action)
    fun background(project: Project?, action: (ProgressIndicator) -> Unit) = ProgressManager.getInstance().run(object : Task.Backgroundable(project, "Tickwise", true) {
        override fun run(indicator: ProgressIndicator) { try { action(indicator) } catch (error: com.intellij.openapi.progress.ProcessCanceledException) { throw error } catch (error: Exception) { fail(project, error) } }
    })
}

object Connection {
    /** Test server started by `pnpm demo`. It only listens on this machine, so its key is public. */
    private const val DEMO = "http://127.0.0.1:8000"
    private const val DEMO_KEY = "tw_test_demo"

    fun connect(project: Project?) {
        val typed = Messages.showInputDialog(project, t("Address of your Tickwise server"), t("Connect Tickwise"), null, Tickwise.get().server, object : InputValidatorEx {
            override fun getErrorText(text: String) = if (text.isBlank() || normalizeServer(text) != null) null else t("Enter a web address, for example https://tickwise.example.com.")
            override fun checkInput(text: String) = normalizeServer(text) != null
            override fun canClose(text: String) = checkInput(text)
        }) ?: return
        val server = normalizeServer(typed) ?: return
        if (isInsecure(server) && Messages.showDialog(project, t("Your key and statistics will travel unencrypted. An https address is safer."), t("This address isn’t encrypted."), arrayOf(Messages.getCancelButton(), t("Continue anyway")), 0, Messages.getWarningIcon()) != 1) return
        when (Messages.showDialog(project, t("Your browser opens and you check a code. You can also paste an API key: it is kept in the IDE’s password safe."), t("How do you want to sign in?"), arrayOf(t("Approve on the website"), t("Paste an API key"), Messages.getCancelButton()), 0, null)) {
            0 -> Commands.background(project) { indicator -> approve(server, indicator)?.let { use(project, server, it) } }
            1 -> Messages.showPasswordDialog(project, t("It starts with tw_"), t("API key"), null)?.trim()?.takeIf { it.isNotEmpty() }?.let { key -> Commands.background(project) { use(project, server, key) } }
        }
    }

    fun demo(project: Project?) = Commands.background(project) {
        val device = try { startDevice(DEMO) } catch (_: Exception) { throw IllegalStateException(t("The demo server isn’t answering. Run “pnpm demo” in the project folder, then try again.")) }
        Settings.get().sites[DEMO] = originOf(device["verification_uri"].text().orEmpty())
        use(project, DEMO, DEMO_KEY)
    }

    fun disconnect(project: Project?) {
        if (Messages.showDialog(project, t("The key is erased from this computer. You can also revoke it on the website."), t("Disconnect Tickwise?"), arrayOf(t("Disconnect"), Messages.getCancelButton()), 0, null) == 0) Tickwise.get().disconnect()
    }

    private fun startDevice(server: String) = Tickwise.get().transport(server, null).request("POST", "/auth/device", body = mapOf("client_name" to Tickwise.get().editor, "machine_name" to Settings.get().machine.ifEmpty { Tickwise.get().machine })).obj()
        ?: throw ApiError(200, t("This address doesn’t answer like a Tickwise server."))

    /** A rejected key is never saved. */
    private fun use(project: Project?, server: String, key: String) {
        Tickwise.get().transport(server, key).today()
        Keys.write(server, key)
        Settings.get().server = server
        Tickwise.get().reconnect()
        Commands.notify(project, t("Tickwise is connected"))
        if (PasswordSafe.instance.isMemoryOnly) Commands.notify(project, t("No password safe is available: your key will be forgotten when the IDE closes. Choose KeePass in Settings, Appearance & Behavior, System Settings, Passwords."), NotificationType.WARNING)
    }

    private fun approve(server: String, indicator: ProgressIndicator): String? {
        val device = startDevice(server)
        val url = approvalUrl(device["verification_uri"].text().orEmpty(), device["user_code"].text().orEmpty())
        Settings.get().sites[server] = originOf(url)
        indicator.text = t("check the code {0} in your browser", device["user_code"].text())
        BrowserUtil.browse(url)
        val end = System.currentTimeMillis() + ((device["expires_in"].number() ?: 600.0) * 1000).toLong()
        var wait = maxOf(1.0, device["interval"].number() ?: 5.0).toLong() * 1000
        while (System.currentTimeMillis() < end) {
            repeat((wait / 200).toInt()) { indicator.checkCanceled(); Thread.sleep(200) }
            try {
                return Tickwise.get().transport(server, null).request("POST", "/auth/device/token", body = mapOf("device_code" to device["device_code"])).obj()?.get("api_key").text()
            } catch (error: ApiError) {
                if (error.status == 429) wait = maxOf(wait + 1000, (error.retryAfterSeconds ?: 0) * 1000) else if (error.status != 428) throw error
            } catch (_: java.io.IOException) { /* A network drop doesn't lose the request. */ }
        }
        throw IllegalStateException(t("The code has expired. Start signing in again."))
    }
}

/** A menu action. Its text follows the system language, like the rest of the plugin. */
abstract class Action(private val command: String, private val title: () -> String, private val shown: () -> Boolean = { true }) : DumbAwareAction() {
    override fun getActionUpdateThread() = ActionUpdateThread.BGT
    override fun update(event: AnActionEvent) { event.presentation.text = title(); event.presentation.isEnabledAndVisible = shown() }
    override fun actionPerformed(event: AnActionEvent) = Commands.run(command, event.project)
}
private fun connected() = Tickwise.get().status() != "setup"
class ConnectAction : Action("connect", { t("Sign in") })
class DemoAction : Action("demo", { t("Try the demo") }, { !connected() })
class DisconnectAction : Action("disconnect", { t("Sign out") }, ::connected)
class PauseAction : Action("pause", { t("Pause") }, { connected() && !Tickwise.get().paused })
class ResumeAction : Action("resume", { t("Resume") }, { connected() && Tickwise.get().paused })
class OpenAction : Action("open", { t("Open the full view") })
class SiteAction : Action("site", { t("Open the website") }, ::connected)
class LinkAction : Action("linkAgent", { t("Link an agent") })
class LogAction : Action("log", { t("Show recent uploads") })
class DiagnosticAction : Action("diagnostic", { t("Diagnostics") })
class RefreshAction : Action("refresh", { t("Refresh") }, ::connected)
