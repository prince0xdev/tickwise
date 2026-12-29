package io.github.prince0xdev.tickwise.core

import com.google.gson.GsonBuilder
import com.google.gson.JsonElement
import com.google.gson.JsonObject
import com.google.gson.stream.JsonReader
import com.google.gson.stream.JsonToken
import org.tomlj.Toml
import org.tomlj.TomlArray
import org.tomlj.TomlTable
import java.io.StringReader
import java.nio.file.Files
import java.nio.file.Path

data class LinkState(val linked: Boolean, val warnings: List<String>)

/** An agent the plugin can link: it sets its OpenTelemetry export, nothing else. */
interface Agent {
    val name: String
    val path: Path
    fun look(server: String): LinkState
    fun link(server: String, key: String)
    fun unlink()
    fun sends(server: String): String
}

private fun readText(path: Path) = if (Files.exists(path)) Files.readString(path) else ""
private fun home(variable: String, folder: String): Path = System.getenv(variable)?.takeIf { it.isNotEmpty() }?.let(Path::of) ?: Path.of(System.getProperty("user.home"), folder)

class ClaudeCode(override val path: Path = home("CLAUDE_CONFIG_DIR", ".claude").resolve("settings.json")) : Agent {
    override val name = "Claude Code"
    override fun sends(server: String) = t("Claude Code enverra ses sessions, ses tokens et ses coûts à {0}. Ni prompt, ni réponse, ni code.", server)

    private fun wanted(server: String, key: String) = linkedMapOf(
        "CLAUDE_CODE_ENABLE_TELEMETRY" to "1", "OTEL_METRICS_EXPORTER" to "otlp", "OTEL_LOGS_EXPORTER" to "otlp", "OTEL_EXPORTER_OTLP_PROTOCOL" to "http/json",
        "OTEL_EXPORTER_OTLP_METRICS_ENDPOINT" to "$server/api/v1/otlp/v1/metrics", "OTEL_EXPORTER_OTLP_LOGS_ENDPOINT" to "$server/api/v1/otlp/v1/logs",
        "OTEL_EXPORTER_OTLP_HEADERS" to "X-API-Key=$key", "OTEL_METRICS_INCLUDE_ACCOUNT_UUID" to "false",
    )
    /** These options would send prompts, answers or code. */
    private val content = listOf("OTEL_LOG_USER_PROMPTS", "OTEL_LOG_ASSISTANT_RESPONSES", "OTEL_LOG_TOOL_DETAILS", "OTEL_LOG_TOOL_CONTENT", "OTEL_LOG_RAW_API_BODIES")

    private fun settings(): JsonObject {
        val text = readText(path)
        if (text.isBlank()) return JsonObject()
        // Gson's reader accepts too much: strict JSON is required so that rewriting loses nothing.
        val value = JsonReader(StringReader(text)).use { reader ->
            GSON.getAdapter(JsonElement::class.java).read(reader).also { if (reader.peek() != JsonToken.END_DOCUMENT) throw IllegalArgumentException(t("Le fichier de réglages n’est pas un objet JSON.")) }
        }
        return value.obj() ?: throw IllegalArgumentException(t("Le fichier de réglages n’est pas un objet JSON."))
    }

    override fun look(server: String): LinkState {
        val env = settings()["env"].obj() ?: JsonObject()
        val current = listOf("OTEL_EXPORTER_OTLP_METRICS_ENDPOINT", "OTEL_EXPORTER_OTLP_LOGS_ENDPOINT", "OTEL_EXPORTER_OTLP_ENDPOINT").firstNotNullOfOrNull { env[it].text() }
        val linked = current == wanted(server, "")["OTEL_EXPORTER_OTLP_METRICS_ENDPOINT"]
        val open = content.filter { env[it].text() !in listOf(null, "", "0", "false") }
        return LinkState(linked, listOfNotNull(
            current?.takeIf { !linked }?.let { t("Attention : cet export part aujourd’hui vers {0}. Il sera remplacé.", it) },
            open.takeIf { it.isNotEmpty() }?.let { t("Attention : {0} est actif dans ce fichier. Du contenu partirait aussi. Retire-le avant de continuer.", it.joinToString(", ")) },
        ))
    }

    override fun link(server: String, key: String) {
        val settings = settings()
        val env = settings["env"].obj() ?: JsonObject().also { settings.add("env", it) }
        wanted(server, key).forEach(env::addProperty)
        write(settings)
    }

    override fun unlink() {
        val settings = settings()
        val env = settings["env"].obj() ?: return
        wanted("", "").keys.forEach(env::remove)
        if (env.size() == 0) settings.remove("env")
        write(settings)
    }

    private fun write(settings: JsonObject) = writePrivate(path, GsonBuilder().setPrettyPrinting().serializeNulls().disableHtmlEscaping().create().toJson(settings) + "\n")
}

/**
 * Only Codex's metrics are linked: numbers, no text.
 * Its logs (`exporter`) contain the commands it ran, their output and the account's email. Never link them.
 */
class Codex(override val path: Path = home("CODEX_HOME", ".codex").resolve("config.toml")) : Agent {
    override val name = "Codex"
    override fun sends(server: String) = t("Codex enverra ses tokens, ses modèles et ses durées à {0}, avec quelques mesures techniques. Ni prompt, ni commande, ni code.", server) + " " +
        t("Codex ne dit pas sur quel projet il travaille : son temps apparaîtra sans projet.")

    override fun look(server: String): LinkState {
        val text = readText(path)
        val otel = load(text).table("otel")
        val current = endpoint(otel["metrics_exporter"])
        val ours = strip(text) != text
        val linked = ours && current == metrics(server)
        return LinkState(linked, listOfNotNull(
            t("L’ancienne adresse de Tickwise sera remplacée.").takeIf { ours && !linked },
            current?.takeIf { !ours }?.let { t("Attention : « metrics_exporter » est déjà réglé vers {0}. Retire cette ligne du fichier avant de continuer.", it) },
            t("Attention : les journaux de Codex partent aussi vers Tickwise, avec tes commandes et leur résultat. Retire « exporter » du fichier.").takeIf { endpoint(otel["exporter"])?.startsWith("$server/") == true },
        ))
    }

    override fun link(server: String, key: String) = writePrivate(path, addExport(readText(path), server, key))
    override fun unlink() = writePrivate(path, removeExport(readText(path)))

    companion object {
        private const val START = "# >>> Tickwise"
        private const val END = "# <<< Tickwise"
        private val BLOCK = Regex("(?dm)^$START[^\\n]*\\n(?:[^\\n]*\\n)*?$END[^\\n]*(?:\\n|\\z)")
        private val HEADER = Regex("(?dm)^[ \\t]*\\[[ \\t]*otel[ \\t]*][^\\n]*(?:\\n|\\z)")

        private fun metrics(server: String) = "$server/api/v1/otlp/v1/metrics"
        private fun strip(text: String) = BLOCK.replace(text, "")
        private fun line(server: String, key: String) = "metrics_exporter = { otlp-http = { endpoint = ${GSON.toJson(metrics(server))}, protocol = \"json\", headers = { \"X-API-Key\" = ${GSON.toJson(key)} } } }"

        private fun load(text: String): Map<String, Any?> {
            val result = Toml.parse(text)
            if (result.hasErrors()) throw IllegalArgumentException(result.errors().first().toString())
            return plain(result) as Map<String, Any?>
        }
        private fun plain(value: Any?): Any? = when (value) {
            is TomlTable -> value.keySet().associateWith { plain(value.get(listOf(it))) }
            is TomlArray -> value.toList().map(::plain)
            else -> value
        }
        private fun Map<*, *>.table(name: String) = this[name] as? Map<*, *> ?: emptyMap<Any, Any>()
        private fun endpoint(exporter: Any?): String? = when (exporter) {
            null -> null
            is Map<*, *> -> (exporter.table("otlp-http")["endpoint"] ?: exporter.table("otlp-grpc")["endpoint"] ?: "?").toString()
            else -> exporter.toString()
        }
        /** The other settings, without our export. An empty `otel` table doesn't count. */
        private fun rest(text: String): Map<String, Any?> {
            val config = load(text)
            val otel = config["otel"] as? Map<*, *> ?: return config
            val others = otel - "metrics_exporter"
            return if (others.isEmpty()) config - "otel" else config + ("otel" to others)
        }

        /** Adds the export without touching comments. The result is read back: if anything else moved, nothing is written. */
        fun addExport(text: String, server: String, key: String): String {
            val base = strip(text)
            if (load(base).table("otel")["metrics_exporter"] != null) throw IllegalArgumentException(t("« metrics_exporter » est déjà réglé dans ce fichier. Retire cette ligne, puis recommence."))
            val start = "$START : ${t("écrit par l’extension, « Délier » le retire")}"
            val header = HEADER.find(base)
            val after = if (header != null) {
                val at = header.range.last + 1
                val before = base.substring(0, at)
                "$before${if (before.endsWith("\n")) "" else "\n"}$start\n${line(server, key)}\n$END\n${base.substring(at)}"
            } else "$base${if (base.isNotEmpty() && !base.endsWith("\n")) "\n" else ""}$start\n[otel]\n${line(server, key)}\n$END\n"
            return checked(base, after)
        }

        fun removeExport(text: String) = checked(text, strip(text))

        private fun checked(before: String, after: String): String {
            if (runCatching { rest(before) == rest(after) }.getOrDefault(false)) return after
            throw IllegalArgumentException(t("Ce fichier ne peut pas être modifié sans risque. Rien n’a été changé."))
        }
    }
}
