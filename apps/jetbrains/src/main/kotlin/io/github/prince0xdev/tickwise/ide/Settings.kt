package io.github.prince0xdev.tickwise.ide

import com.intellij.credentialStore.CredentialAttributes
import com.intellij.credentialStore.generateServiceName
import com.intellij.ide.passwordSafe.PasswordSafe
import com.intellij.openapi.components.PersistentStateComponent
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.State
import com.intellij.openapi.components.Storage
import com.intellij.openapi.components.service
import com.intellij.openapi.options.BoundConfigurable
import com.intellij.ui.dsl.builder.AlignX
import com.intellij.ui.dsl.builder.bindText
import com.intellij.ui.dsl.builder.panel
import com.intellij.ui.dsl.builder.rows
import com.intellij.util.xmlb.XmlSerializerUtil
import io.github.prince0xdev.tickwise.core.t

/** The plugin's settings. The key is never here: it stays in the IDE's password safe. */
@Service(Service.Level.APP)
@State(name = "Tickwise", storages = [Storage("tickwise.xml")])
class Settings : PersistentStateComponent<Settings> {
    var server: String = ""
    var machine: String = ""
    var exclude: MutableList<String> = mutableListOf()
    /** Each server's website address, which it gives when signing in. */
    var sites: MutableMap<String, String> = mutableMapOf()
    var layout: String = ""

    override fun getState() = this
    override fun loadState(state: Settings) = XmlSerializerUtil.copyBean(state, this)

    companion object { fun get(): Settings = service() }
}

/** One key per server: changing the address never sends another server's key. Read it off the UI thread. */
object Keys {
    private fun place(server: String) = CredentialAttributes(generateServiceName("Tickwise", server))
    fun read(server: String): String? = if (server.isEmpty()) null else PasswordSafe.instance.getPassword(place(server))?.takeIf { it.isNotEmpty() }
    fun write(server: String, key: String?) = PasswordSafe.instance.setPassword(place(server), key)
}

class SettingsPage : BoundConfigurable("Tickwise") {
    private val settings = Settings.get()
    override fun createPanel() = panel {
        row(t("Serveur")) {
            label(settings.server.ifEmpty { t("aucun") })
            button(t("Connecter Tickwise")) { Connection.connect(null) }
        }
        row(t("Nom de cette machine")) {
            textField().align(AlignX.FILL).bindText(settings::machine).comment(t("Vide : le nom du système."))
        }
        row(t("Chemins jamais suivis")) {
            textArea().align(AlignX.FILL).rows(4)
                .bindText({ settings.exclude.joinToString("\n") }, { text -> settings.exclude = text.lines().map { it.trim() }.filter { it.isNotEmpty() }.toMutableList() })
                .validationOnApply { area -> area.text.lines().map { it.trim() }.firstOrNull { rule -> runCatching { Regex(rule) }.isFailure }?.let { error(t("« {0} » n’est pas une expression régulière valide.", it)) } }
                .comment(t("Un morceau de chemin ou une expression régulière par ligne, en plus de ceux du site."))
        }
    }
    override fun apply() { super.apply(); Tickwise.get().reconnect() }
}
