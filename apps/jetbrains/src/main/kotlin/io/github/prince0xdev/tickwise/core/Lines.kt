package io.github.prince0xdev.tickwise.core

data class Change(val text: String, val removedLines: Int, val startLine: Int)
data class LineCount(val human: Int, val unknown: Int)

/**
 * Counts changed lines by origin. Same rule as the VS Code extension:
 * an insertion too big to be typing is "unknown". Nothing is ever credited to AI.
 * The text is read here, then forgotten.
 */
class LineCounter {
    private val touched = HashMap<String, MutableSet<Int>>()
    private val unknown = HashMap<String, Int>()

    @Synchronized
    fun add(path: String, changes: List<Change>, external: Boolean = false, undo: Boolean = false) {
        if (changes.isEmpty() || undo) return
        val sameEverywhere = changes.all { it.text == changes[0].text }
        for (change in changes) {
            val added = change.text.count { it == '\n' } + 1
            if (external || !sameEverywhere || !looksTyped(change.text)) {
                unknown.merge(path, maxOf(added, change.removedLines + 1), Int::plus)
            } else {
                val lines = touched.getOrPut(path) { HashSet() }
                lines += change.startLine
                if (added > 1) lines += change.startLine + added - 1
            }
        }
    }

    /** Returns a file's count and starts again from zero. */
    @Synchronized
    fun take(path: String) = LineCount(touched.remove(path)?.size ?: 0, unknown.remove(path) ?: 0)
}

/** Typing: a few characters, a completed word, or a line break with its indent. */
fun looksTyped(text: String): Boolean {
    val content = text.trim()
    if ('\n' in text) return content.length <= 2
    return content.length < 12 || (content.none { it.isWhitespace() } && content.length <= 40)
}
