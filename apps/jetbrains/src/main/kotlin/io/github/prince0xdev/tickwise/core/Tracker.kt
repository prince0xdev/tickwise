package io.github.prince0xdev.tickwise.core

import java.util.UUID

const val SAME_FILE_SECONDS = 120.0

data class Activity(
    /** Full path, for exclusions. It never leaves. */
    val path: String,
    /** Path from the project's root. This is the one that leaves, after masking. */
    val entity: String,
    val project: String?, val branch: String?, val language: String?, val category: String,
    val machine: String?, val editor: String, val lines: Int, val line: Int, val column: Int, val isWrite: Boolean,
)

/** Decides when activity deserves a heartbeat: another file, a save, or 2 minutes gone. */
class Tracker {
    private var last: Pair<String, Double>? = null

    @Synchronized
    fun isDue(path: String, isWrite: Boolean, time: Double): Boolean {
        val (lastPath, lastTime) = last ?: return true
        return isWrite || lastPath != path || time - lastTime >= SAME_FILE_SECONDS
    }

    @Synchronized
    fun record(activity: Activity, count: LineCount, time: Double): Entry {
        last = activity.path to time
        return Entry(activity.path, with(activity) {
            Beat(UUID.randomUUID().toString(), entity, "file", time, category, project, branch, language, editor, machine, isWrite, lines, line, column, count.human, count.unknown)
        })
    }

    /** After a pause, the same file must start again right away. */
    @Synchronized
    fun reset() { last = null }
}

private val TESTS = Regex("""(^|/)(tests?|spec|__tests__|e2e)/|[._-](test|spec|cy)\.[^/]+$|(^|/)(test_[^/]+|conftest)\.py$|Tests?\.(php|java|kt|cs)$""")
private val DOCS = setOf("md", "markdown", "mdx", "rst", "adoc", "asciidoc", "tex")

fun categoryOf(entity: String, debugging: Boolean): String = when {
    debugging -> "debugging"
    TESTS.containsMatchIn(entity) -> "writing_tests"
    extensionOf(entity) in DOCS -> "writing_docs"
    else -> "coding"
}

private fun extensionOf(name: String) = name.substringAfterLast('/').substringAfterLast('.', "").lowercase()

/** The same names as VS Code, so a language isn't counted twice. The editor's own name covers the rest. */
private val LANGUAGES = mapOf(
    "ts" to "TypeScript", "tsx" to "TypeScript", "mts" to "TypeScript", "cts" to "TypeScript", "js" to "JavaScript", "jsx" to "JavaScript", "mjs" to "JavaScript", "cjs" to "JavaScript",
    "php" to "PHP", "py" to "Python", "css" to "CSS", "scss" to "SCSS", "html" to "HTML", "htm" to "HTML", "json" to "JSON", "yml" to "YAML", "yaml" to "YAML", "md" to "Markdown", "sql" to "SQL",
    "cs" to "C#", "cpp" to "C++", "cc" to "C++", "hpp" to "C++", "c" to "C", "go" to "Go", "rs" to "Rust", "sh" to "Shell", "bash" to "Shell", "zsh" to "Shell", "vue" to "Vue", "svelte" to "Svelte",
    "java" to "Java", "kt" to "Kotlin", "kts" to "Kotlin", "groovy" to "Groovy", "scala" to "Scala", "rb" to "Ruby", "swift" to "Swift", "dart" to "Dart", "xml" to "XML", "toml" to "TOML",
)

fun languageOf(entity: String, ideName: String?): String? =
    if (entity.lowercase().endsWith(".blade.php")) "Blade" else LANGUAGES[extensionOf(entity)] ?: ideName?.takeIf { it.isNotBlank() }
