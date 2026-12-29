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
            "goal" -> site("/app/objectifs", project)
            "journal" -> site("/app/journal", project)
            "assistant" -> site("/app/assistant", project)
            "project" -> site(tickwise.currentProjectId?.let { "/app/projets/$it" } ?: "/app/projets", project)
            "linkAgent" -> linkAgent(project)
            "log" -> show(project, t("Derniers envois.json")) { tickwise.log() }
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
        val choice = Messages.showDialog(project, t("Quel agent veux-tu mesurer ?"), t("Relier un agent"), (agents.map { it.name } + Messages.getCancelButton()).toTypedArray(), 0, null)
        val agent = agents.getOrNull(choice) ?: return
        val server = Tickwise.get().withKey { server, _ -> server } ?: return Connection.connect(project)
        try {
            val state = try { agent.look(server) } catch (error: Exception) { throw IllegalStateException(t("{0} est illisible, rien n’a été changé. {1}", agent.path, describe(error))) }
            if (state.linked) {
                val next = Messages.showDialog(project, t("Réglages : {0}", agent.path), t("{0} est déjà relié à Tickwise.", agent.name), arrayOf(t("Mettre à jour la clé"), t("Délier"), Messages.getCancelButton()), 0, null)
                if (next == 1) { agent.unlink(); notify(project, t("{0} n’envoie plus rien à Tickwise. Relance tes sessions ouvertes.", agent.name)) }
                if (next != 0) return
            } else {
                val detail = (listOf(t("Tickwise va ajouter l’export OpenTelemetry dans {0}.", agent.path), agent.sends(server), t("Ta clé Tickwise sera écrite dans ce fichier, lisible par toi seul.")) + state.warnings).joinToString("\n\n")
                if (Messages.showDialog(project, detail, t("Relier {0} à Tickwise ?", agent.name), arrayOf(t("Relier"), Messages.getCancelButton()), 0, null) != 0) return
            }
            Tickwise.get().withKey(agent::link)
            notify(project, t("{0} est relié. Relance tes sessions ouvertes pour les mesurer.", agent.name))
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
        val typed = Messages.showInputDialog(project, t("Adresse de ton serveur Tickwise"), t("Connecter Tickwise"), null, Tickwise.get().server, object : InputValidatorEx {
            override fun getErrorText(text: String) = if (text.isBlank() || normalizeServer(text) != null) null else t("Écris une adresse web, par exemple https://tickwise.example.com.")
            override fun checkInput(text: String) = normalizeServer(text) != null
            override fun canClose(text: String) = checkInput(text)
        }) ?: return
        val server = normalizeServer(typed) ?: return
        if (isInsecure(server) && Messages.showDialog(project, t("Ta clé et tes statistiques passeront en clair sur le réseau. Préfère une adresse en https."), t("Cette adresse n’est pas chiffrée."), arrayOf(Messages.getCancelButton(), t("Continuer quand même")), 0, Messages.getWarningIcon()) != 1) return
        when (Messages.showDialog(project, t("Le navigateur s’ouvre et tu vérifies un code. Tu peux aussi coller une clé API : elle est gardée dans le coffre de l’IDE."), t("Comment te connecter ?"), arrayOf(t("Approuver sur le site"), t("Coller une clé API"), Messages.getCancelButton()), 0, null)) {
            0 -> Commands.background(project) { indicator -> approve(server, indicator)?.let { use(project, server, it) } }
            1 -> Messages.showPasswordDialog(project, t("Elle commence par tw_"), t("Clé API"), null)?.trim()?.takeIf { it.isNotEmpty() }?.let { key -> Commands.background(project) { use(project, server, key) } }
        }
    }

    fun demo(project: Project?) = Commands.background(project) {
        val device = try { startDevice(DEMO) } catch (_: Exception) { throw IllegalStateException(t("Le serveur de démonstration ne répond pas. Lance « pnpm demo » dans le dossier du projet, puis réessaie.")) }
        Settings.get().sites[DEMO] = originOf(device["verification_uri"].text().orEmpty())
        use(project, DEMO, DEMO_KEY)
    }

    fun disconnect(project: Project?) {
        if (Messages.showDialog(project, t("La clé est effacée de ce poste. Tu peux aussi la révoquer sur le site."), t("Déconnecter Tickwise ?"), arrayOf(t("Déconnecter"), Messages.getCancelButton()), 0, null) == 0) Tickwise.get().disconnect()
    }

    private fun startDevice(server: String) = Tickwise.get().transport(server, null).request("POST", "/auth/device", body = mapOf("client_name" to Tickwise.get().editor, "machine_name" to Settings.get().machine.ifEmpty { Tickwise.get().machine })).obj()
        ?: throw ApiError(200, t("Cette adresse ne répond pas comme un serveur Tickwise."))

    /** A rejected key is never saved. */
    private fun use(project: Project?, server: String, key: String) {
        Tickwise.get().transport(server, key).today()
        Keys.write(server, key)
        Settings.get().server = server
        Tickwise.get().reconnect()
        Commands.notify(project, t("Tickwise est connecté"))
        if (PasswordSafe.instance.isMemoryOnly) Commands.notify(project, t("Aucun coffre de mots de passe n’est disponible : ta clé sera oubliée à la fermeture. Choisis KeePass dans les réglages, Apparence et comportement, Réglages système, Mots de passe."), NotificationType.WARNING)
    }

    private fun approve(server: String, indicator: ProgressIndicator): String? {
        val device = startDevice(server)
        val url = approvalUrl(device["verification_uri"].text().orEmpty(), device["user_code"].text().orEmpty())
        Settings.get().sites[server] = originOf(url)
        indicator.text = t("vérifie le code {0} dans ton navigateur", device["user_code"].text())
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
        throw IllegalStateException(t("Le code a expiré. Relance la connexion."))
    }
}

/** A menu action. Its text follows the system language, like the rest of the plugin. */
abstract class Action(private val command: String, private val title: () -> String, private val shown: () -> Boolean = { true }) : DumbAwareAction() {
    override fun getActionUpdateThread() = ActionUpdateThread.BGT
    override fun update(event: AnActionEvent) { event.presentation.text = title(); event.presentation.isEnabledAndVisible = shown() }
    override fun actionPerformed(event: AnActionEvent) = Commands.run(command, event.project)
}
private fun connected() = Tickwise.get().status() != "setup"
class ConnectAction : Action("connect", { t("Se connecter") })
class DemoAction : Action("demo", { t("Essayer la démo") }, { !connected() })
class DisconnectAction : Action("disconnect", { t("Se déconnecter") }, ::connected)
class PauseAction : Action("pause", { t("Mettre en pause") }, { connected() && !Tickwise.get().paused })
class ResumeAction : Action("resume", { t("Reprendre") }, { connected() && Tickwise.get().paused })
class OpenAction : Action("open", { t("Ouvrir la vue complète") })
class SiteAction : Action("site", { t("Ouvrir le site") }, ::connected)
class LinkAction : Action("linkAgent", { t("Relier un agent") })
class LogAction : Action("log", { t("Voir les derniers envois") })
class DiagnosticAction : Action("diagnostic", { t("Diagnostic") })
class RefreshAction : Action("refresh", { t("Actualiser") }, ::connected)
