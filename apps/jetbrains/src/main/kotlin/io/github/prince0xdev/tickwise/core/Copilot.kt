package io.github.prince0xdev.tickwise.core

import java.io.File
import java.nio.file.Files
import java.nio.file.InvalidPathException
import java.nio.file.Path

/** Copilot CLI has no settings file for its export: the plugin starts it, and nothing is written. Same rules as `apps/vscode/src/copilot.ts`. */
object Copilot {
    private val OTEL = Regex("^(COPILOT_)?OTEL_", RegexOption.IGNORE_CASE)

    /** Finds the program in the PATH. Relative folders are skipped: a project must not be able to provide its own `copilot`. */
    fun find(env: Map<String, String>, windows: Boolean = File.separatorChar == '\\'): Path? {
        val names = if (windows) listOf("copilot.exe", "copilot.cmd", "copilot.bat") else listOf("copilot")
        return (env["PATH"] ?: env["Path"] ?: "").split(File.pathSeparatorChar).asSequence()
            .mapNotNull { try { Path.of(it).takeIf(Path::isAbsolute) } catch (_: InvalidPathException) { null } }
            .flatMap { folder -> names.asSequence().map(folder::resolve) }
            .firstOrNull { Files.isRegularFile(it) && Files.isExecutable(it) }
    }

    /**
     * The whole environment of Copilot, and of it alone.
     * - Only the metrics leave. Copilot's traces name the repository, the branch and the commit, whatever the options.
     * - An address inherited from elsewhere would turn the traces on, or receive the key: every OpenTelemetry variable is dropped first.
     * - Copilot removes these variables before it runs a command, so the key doesn't reach the programs it starts.
     */
    fun environment(server: String, key: String, env: Map<String, String>): Map<String, String> = env.filterKeys { !OTEL.containsMatchIn(it) } + mapOf(
        "COPILOT_OTEL_ENABLED" to "true", "COPILOT_OTEL_CAPTURE_IDENTITY" to "false", "OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT" to "false",
        "OTEL_EXPORTER_OTLP_PROTOCOL" to "http/json", "OTEL_EXPORTER_OTLP_METRICS_ENDPOINT" to "$server/api/v1/otlp/v1/metrics", "OTEL_EXPORTER_OTLP_HEADERS" to "X-API-Key=$key",
    )

    /** On Windows, npm installs a `.cmd` file, which only `cmd.exe` can start. */
    fun command(path: Path, env: Map<String, String>): List<String> =
        if (Regex("\\.(cmd|bat)$", RegexOption.IGNORE_CASE).containsMatchIn(path.toString())) listOf(env["ComSpec"] ?: "cmd.exe", "/d", "/c", path.toString()) else listOf(path.toString())
}
