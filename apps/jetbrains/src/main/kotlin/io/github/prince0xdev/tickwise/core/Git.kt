package io.github.prince0xdev.tickwise.core

import java.io.IOException
import java.nio.file.Files
import java.nio.file.Path

data class GitInfo(val root: Path, val branch: String?)

/** Walks up to the repository and reads the branch from HEAD, without running `git`. Handles worktrees. */
fun findGit(start: Path): GitInfo? {
    var folder: Path? = start
    while (folder != null) {
        val git = folder.resolve(".git")
        val head = read(git.resolve("HEAD")) ?: read(git)?.let { link ->
            Regex("(?m)^gitdir: (.+)$").find(link)?.let { read(folder!!.resolve(it.groupValues[1].trim()).normalize().resolve("HEAD")) }
        }
        if (!head.isNullOrEmpty()) return GitInfo(folder, Regex("(?m)^ref: refs/heads/(.+)$").find(head)?.groupValues?.get(1)?.trim())
        folder = folder.parent
    }
    return null
}

private fun read(path: Path): String? = try { if (Files.isRegularFile(path)) Files.readString(path) else null } catch (_: IOException) { null }

/** Path sent to the server: relative to the project, or just the file name if it is elsewhere. */
fun relativeEntity(path: String, root: String?): String {
    val clean = path.replace('\\', '/')
    val base = root?.replace('\\', '/')?.removeSuffix("/")
    return if (base != null && clean.startsWith("$base/")) clean.substring(base.length + 1) else clean.substringAfterLast('/')
}
