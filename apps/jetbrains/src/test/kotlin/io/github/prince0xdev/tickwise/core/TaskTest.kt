package io.github.prince0xdev.tickwise.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** The same cases as `apps/vscode/test/tasks.test.ts`. */
class TaskTest {
    private val watch = TaskWatch()
    /** Asks every 30 seconds, like the plugin, and keeps what is sent. */
    private fun run(from: Int, to: Int, focused: Boolean = true) = (from..to step 30).mapNotNull { time -> watch.next(time.toDouble(), focused)?.let { time to it } }

    @Test fun `sends at the start, every two minutes, then hands the time back`() {
        watch.start("a", "building", 0.0)
        assertEquals(listOf(0 to "building", 120 to "building", 240 to "building"), run(0, 270))
        watch.end("a")
        assertEquals(listOf(280 to DONE), run(280, 600))
    }

    @Test fun `stops counting a task that never ends`() {
        watch.start("server", "building", 0.0)
        val sent = run(0, 8 * 3600)
        assertEquals(TASK_LIMIT_SECONDS.toInt() to DONE, sent.last())
        assertEquals(9, sent.size)
    }

    @Test fun `counts nothing while the window is in the background`() {
        watch.start("a", "building", 0.0)
        assertEquals(emptyList<Any>(), run(0, 300, false))
        assertEquals("building", watch.next(310.0, true))
        assertEquals(DONE, watch.next(320.0, false))
        assertEquals(emptyList<Any>(), run(330, 600, false))
    }

    @Test fun `lets typing win over a running task`() {
        watch.start("a", "building", 0.0)
        assertEquals("building", watch.next(0.0, true))
        watch.worked(30.0)
        assertEquals(emptyList<Any>(), run(30, 149))
        assertEquals("building", watch.next(150.0, true))
        watch.worked(160.0)
        watch.end("a")
        assertNull(watch.next(170.0, true))
    }

    @Test fun `follows a build with its tests`() {
        watch.start("a", "building", 0.0)
        watch.next(0.0, true)
        watch.end("a")
        watch.start("b", "running_tests", 10.0)
        assertEquals("running_tests", watch.next(10.0, true))
        watch.start("c", "building", 20.0)
        assertEquals("building", watch.next(20.0, true))
        watch.end("c")
        assertEquals("running_tests", watch.next(25.0, true))
    }
}
