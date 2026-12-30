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
    override fun sends(server: String) = t("Claude Code will send its sessions, tokens, costs, working time and line counts to {0}, along with your account’s email and a few technical measurements. No prompts, no answers, no code.", server) + " " +
        t("Tickwise adds the name of the project, masked if you asked for it.")

    /** Only the measurements: numbers, no text. The key goes with them alone, never to another export the person may have. */
    private fun wanted(server: String, key: String) = linkedMapOf(
        "CLAUDE_CODE_ENABLE_TELEMETRY" to "1", "OTEL_METRICS_EXPORTER" to "otlp", "OTEL_EXPORTER_OTLP_METRICS_PROTOCOL" to "http/json",
        "OTEL_EXPORTER_OTLP_METRICS_ENDPOINT" to "$server/api/v1/otlp/v1/metrics",
        "OTEL_EXPORTER_OTLP_METRICS_HEADERS" to "X-API-Key=$key", "OTEL_METRICS_INCLUDE_ACCOUNT_UUID" to "false",
    )
    /** Removes our variables, and those of 0.1.0-preview.1, which also linked the logs and shared the key with every export. */
    private fun clean(env: JsonObject) {
        wanted("", "").keys.forEach(env::remove)
        if (env["OTEL_EXPORTER_OTLP_LOGS_ENDPOINT"].text()?.endsWith("/api/v1/otlp/v1/logs") == true)
            listOf("OTEL_LOGS_EXPORTER", "OTEL_EXPORTER_OTLP_LOGS_ENDPOINT", "OTEL_EXPORTER_OTLP_PROTOCOL", "OTEL_EXPORTER_OTLP_HEADERS").forEach(env::remove)
    }

    private fun settings(): JsonObject {
        val text = readText(path)
        if (text.isBlank()) return JsonObject()
        // Gson's reader accepts too much: strict JSON is required so that rewriting loses nothing.
        val value = JsonReader(StringReader(text)).use { reader ->
            GSON.getAdapter(JsonElement::class.java).read(reader).also { if (reader.peek() != JsonToken.END_DOCUMENT) throw IllegalArgumentException(t("The settings file isn’t a JSON object.")) }
        }
        return value.obj() ?: throw IllegalArgumentException(t("The settings file isn’t a JSON object."))
    }

    override fun look(server: String): LinkState {
        val env = settings()["env"].obj() ?: JsonObject()
        val current = listOf("OTEL_EXPORTER_OTLP_METRICS_ENDPOINT", "OTEL_EXPORTER_OTLP_ENDPOINT").firstNotNullOfOrNull { env[it].text() }
        val linked = current == wanted(server, "")["OTEL_EXPORTER_OTLP_METRICS_ENDPOINT"]
        return LinkState(linked, listOfNotNull(
            current?.takeIf { !linked }?.let { t("Warning: this export currently goes to {0}. It will be replaced.", it) },
        ))
    }

    override fun link(server: String, key: String) {
        val settings = settings()
        val env = settings["env"].obj() ?: JsonObject().also { settings.add("env", it) }
        clean(env)
        wanted(server, key).forEach(env::addProperty)
        write(settings)
    }

    override fun unlink() {
        val settings = settings()
        val env = settings["env"].obj() ?: return
        clean(env)
        if (env.size() == 0) settings.remove("env")
        write(settings)
    }

    /**
     * True if this session was started in this folder. Claude Code keeps each session in a file named after it, in a folder named after the project.
     * We only check that the file exists: it holds the conversation, so it's never opened. Same rules as `claude-sessions.ts` in `apps/vscode`.
     */
    fun startedIn(folder: Path, session: String): Boolean {
        // The identifier comes from the server: it must never lead to another folder.
        if (!SESSION.matches(session)) return false
        val real = runCatching { folder.toRealPath() }.getOrDefault(folder).toString()
        return Files.exists(path.resolveSibling("projects").resolve(real.replace(Regex("[^a-zA-Z0-9]"), "-")).resolve("$session.jsonl"))
    }

    private fun write(settings: JsonObject) = writePrivate(path, GsonBuilder().setPrettyPrinting().serializeNulls().disableHtmlEscaping().create().toJson(settings) + "\n")

    private companion object { val SESSION = Regex("(?i)[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}") }
}

/**
 * Only Codex's metrics are linked: numbers, no text.
 * Its logs (`exporter`) contain the commands it ran, their output and the account's email. Never link them.
 */
class Codex(override val path: Path = home("CODEX_HOME", ".codex").resolve("config.toml")) : Agent {
    override val name = "Codex"
    override fun sends(server: String) = t("Codex will send its tokens, models and durations to {0}, along with a few technical measurements. No prompts, no commands, no code.", server) + " " +
        t("Codex doesn’t say which project it’s working on, so its time will show up without a project.")

    override fun look(server: String): LinkState {
        val text = readText(path)
        val otel = load(text).table("otel")
        val current = endpoint(otel["metrics_exporter"])
        val ours = strip(text) != text
        val linked = ours && current == metrics(server)
        return LinkState(linked, listOfNotNull(
            t("The old Tickwise address will be replaced.").takeIf { ours && !linked },
            current?.takeIf { !ours }?.let { t("Warning: “metrics_exporter” is already set to {0}. Remove that line from the file before you continue.", it) },
            t("Warning: Codex logs also go to Tickwise, with your commands and their output. Remove “exporter” from the file.").takeIf { endpoint(otel["exporter"])?.startsWith("$server/") == true },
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
            if (load(base).table("otel")["metrics_exporter"] != null) throw IllegalArgumentException(t("“metrics_exporter” is already set in this file. Remove that line, then try again."))
            val start = "$START : ${t("written by the extension, “Unlink” removes it")}"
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
            throw IllegalArgumentException(t("This file can’t be changed safely. Nothing was changed."))
        }
    }
}
