package io.github.prince0xdev.tickwise.core

import com.google.gson.JsonObject

data class Privacy(
    val hideFiles: Boolean = false, val hideFolders: Boolean = false, val hideBranches: Boolean = false, val hideProjects: Boolean = false,
    val include: List<String> = emptyList(), val exclude: List<String> = emptyList(),
) {
    companion object {
        fun of(value: JsonObject) = Privacy(
            value["hide_file_names"].flag(), value["hide_folder_names"].flag(), value["hide_branch_names"].flag(), value["hide_project_names"].flag(),
            value["include"].list().mapNotNull { it.text() }, value["exclude"].list().mapNotNull { it.text() },
        )
    }
}

/** An unreadable exclusion blocks uploads instead of being ignored: the file to hide would leave silently. */
class UnreadableRule(rule: String) : Exception(t("The exclusion “{0}” is not a valid regular expression. Nothing is sent until it is fixed.", rule))

private fun pattern(rule: String): Regex? = runCatching { Regex(rule, RegexOption.IGNORE_CASE) }.getOrNull()

private fun tracked(path: String, privacy: Privacy): Boolean {
    val excluded = privacy.exclude.map { pattern(it) ?: throw UnreadableRule(it) }
    return excluded.none { it.containsMatchIn(path) } || privacy.include.mapNotNull(::pattern).any { it.containsMatchIn(path) }
}

/** The name of a project that may leave this machine: masked if asked, `null` if its folder is excluded. */
fun maskProject(folder: String, name: String, privacy: Privacy): String? =
    if (!tracked("${folder.replace('\\', '/')}/", privacy)) null else if (privacy.hideProjects) "Projet masqué" else name

/** Masks on this machine. `null`: this activity must not leave. Exclusions look at the full path. */
fun mask(entry: Entry, privacy: Privacy): Beat? {
    val path = entry.path.replace('\\', '/')
    if (!tracked(path, privacy)) return null
    val beat = entry.beat
    val folder = beat.entity.substringBeforeLast('/', "").let { if (it.isEmpty()) "" else "$it/" }
    val file = beat.entity.substringAfterLast('/')
    val dot = file.lastIndexOf('.')
    return beat.copy(
        // These two names stay French everywhere: the server expects them so.
        entity = (if (privacy.hideFolders || privacy.hideFiles) "" else folder) + if (privacy.hideFiles) "masqué${if (dot > 0) file.substring(dot) else ""}" else file,
        branch = beat.branch.takeUnless { privacy.hideBranches },
        project = if (privacy.hideProjects && !beat.project.isNullOrEmpty()) "Projet masqué" else beat.project,
    )
}
