package io.github.prince0xdev.tickwise.core

import java.nio.file.AtomicMoveNotSupportedException
import java.nio.file.Files
import java.nio.file.Path
import java.nio.file.StandardCopyOption
import java.nio.file.StandardOpenOption

/** Durable queue on disk. Only one IDE process uses a settings folder: one file is enough. */
class Queue(folder: Path, private val limit: Int = 50_000) {
    private val file = folder.resolve("file.jsonl")
    private var items = ArrayList<Entry>()

    init {
        Files.createDirectories(folder)
        // A line cut by a crash, even inside an accent, must not lose the others.
        if (Files.exists(file)) items.addAll(Files.readAllBytes(file).toString(Charsets.UTF_8).lines().mapNotNull(::parse))
        save()
    }

    val size: Int @Synchronized get() = items.size
    @Synchronized fun entries(): List<Entry> = ArrayList(items)
    @Synchronized fun first(count: Int): List<Entry> = ArrayList(items.take(count))

    @Synchronized
    fun add(entry: Entry) {
        items.add(entry)
        if (items.size > limit) { items = ArrayList(items.takeLast(limit)); save() }
        else {
            if (!Files.exists(file)) createPrivate(file)
            Files.writeString(file, "${GSON.toJson(entry)}\n", StandardOpenOption.APPEND)
        }
    }

    @Synchronized
    fun remove(ids: Set<String>) {
        if (ids.isEmpty()) return
        items = items.filterTo(ArrayList()) { it.beat.id !in ids }
        save()
    }

    private fun save() {
        if (items.isEmpty()) { Files.deleteIfExists(file); return }
        writePrivate(file, items.joinToString("") { "${GSON.toJson(it)}\n" })
    }

    private fun parse(line: String): Entry? = try {
        val value = GSON.fromJson(line, com.google.gson.JsonObject::class.java)
        val beat = value["beat"].obj()
        if (value["path"].text() == null || beat?.get("id").text() == null || beat?.get("entity").text() == null) null else GSON.fromJson(value, Entry::class.java)
    } catch (_: RuntimeException) { null }
}

private fun createPrivate(path: Path) {
    Files.deleteIfExists(path)
    try { Files.createFile(path, java.nio.file.attribute.PosixFilePermissions.asFileAttribute(java.nio.file.attribute.PosixFilePermissions.fromString("rw-------"))) }
    catch (_: UnsupportedOperationException) { Files.createFile(path) } // Windows: the user's folder is already private.
}

/** Writes beside, then renames: the file is never half written, and only its owner can read it. */
fun writePrivate(path: Path, text: String) {
    Files.createDirectories(path.toAbsolutePath().parent)
    val target = if (Files.exists(path)) path.toRealPath() else path
    val draft = target.resolveSibling("${target.fileName}.tickwise.tmp")
    createPrivate(draft)
    Files.writeString(draft, text)
    try { Files.move(draft, target, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING) }
    catch (_: AtomicMoveNotSupportedException) { Files.move(draft, target, StandardCopyOption.REPLACE_EXISTING) }
}
