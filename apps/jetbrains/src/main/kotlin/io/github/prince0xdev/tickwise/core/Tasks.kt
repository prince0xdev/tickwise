package io.github.prince0xdev.tickwise.core

/** A server started as a task never ends: past this time, it no longer counts. */
const val TASK_LIMIT_SECONDS = 15 * 60.0
const val DONE = "done"

/** Decides when a running build or test deserves a heartbeat. Typing always comes first. Same rules as `apps/vscode/src/tasks.ts`. */
class TaskWatch {
    private data class Running(val kind: String, val start: Double)
    private val running = LinkedHashMap<Any, Running>()
    /** The task the last heartbeat was about. */
    private var open: String? = null
    private var last = Double.NEGATIVE_INFINITY

    @Synchronized fun start(id: Any, kind: String, time: Double) { running[id] = Running(kind, time); last = Double.NEGATIVE_INFINITY }
    @Synchronized fun end(id: Any) { running.remove(id) }

    /** The person just worked in a file: that time is theirs, not the task's. */
    @Synchronized fun worked(time: Double) { open = null; last = time }

    /** What to send now: the task, [DONE] to hand the time back to the file, or nothing. */
    @Synchronized fun next(time: Double, focused: Boolean): String? {
        val kind = if (focused) running.values.lastOrNull { time - it.start < TASK_LIMIT_SECONDS }?.kind else null
        if (kind != null) {
            if (time - last < SAME_FILE_SECONDS && (open == null || open == kind)) return null
            open = kind; last = time
            return kind
        }
        if (open == null) return null
        open = null; last = Double.NEGATIVE_INFINITY
        return DONE
    }
}
