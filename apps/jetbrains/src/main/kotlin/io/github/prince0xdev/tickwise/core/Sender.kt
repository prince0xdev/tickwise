package io.github.prince0xdev.tickwise.core

import com.google.gson.JsonObject
import java.time.Instant
import kotlin.math.min
import kotlin.math.pow
import kotlin.random.Random

const val BATCH = 100
private const val FIRST_DELAY = 5_000.0
private const val LAST_DELAY = 15 * 60_000.0

/** Empties the queue in batches of 100. After a failure, waits longer and longer. Call it from one thread at a time. */
class Sender(
    private val queue: Queue,
    private val privacy: () -> Privacy,
    private val send: (List<Beat>) -> JsonObject,
    private val onSent: (JsonObject) -> Unit = {},
    private val now: () -> Long = System::currentTimeMillis,
    private val random: () -> Double = Random::nextDouble,
) {
    private var failures = 0
    @Volatile var retryAt = 0L; private set
    @Volatile var state = "ok"; private set
    @Volatile var message = ""; private set

    /** [force] ignores the waiting time, after signing in again for example. */
    fun flush(force: Boolean = false) {
        if (force) { retryAt = 0; failures = 0 }
        if (now() < retryAt) return
        try {
            while (queue.size > 0) {
                val rules = privacy() // Without the masking settings, nothing leaves.
                val masked = queue.first(BATCH).map { it.beat.id to mask(it, rules) }
                queue.remove(masked.filter { it.second == null }.map { it.first }.toSet())
                val beats = masked.mapNotNull { it.second }
                if (beats.isNotEmpty()) sendAll(beats)
            }
            failures = 0; retryAt = 0; state = "ok"; message = ""
        } catch (error: Exception) { fail(error) }
    }

    private fun sendAll(beats: List<Beat>) {
        val result = try { send(beats) } catch (error: ApiError) {
            // A fully rejected batch is split in two, to find the faulty item without losing the others.
            if (error.status !in listOf(400, 413, 422)) throw error
            if (beats.size > 1) {
                val middle = (beats.size + 1) / 2
                sendAll(beats.take(middle)); sendAll(beats.drop(middle))
                return
            }
            json("accepted" to 0, "duplicates" to 0, "rejected" to 1, "results" to listOf(mapOf("id" to beats[0].id, "status" to "rejected", "error" to error.message)))
        }
        val results = result["results"].list().mapNotNull { it.obj() }
        val answered = results.mapNotNull { it["id"].text() }.toSet()
        if (beats.none { it.id in answered }) throw ApiError(200, t("The server didn’t confirm any upload."))
        queue.remove(answered)
        onSent(json(
            "at" to Instant.ofEpochMilli(now()).toString(), "accepted" to result["accepted"], "duplicates" to result["duplicates"], "rejected" to result["rejected"],
            "errors" to results.mapNotNull { it["error"].text() }, "heartbeats" to beats.filter { it.id in answered },
        ))
    }

    private fun fail(error: Exception) {
        failures += 1
        message = describe(error)
        state = when { error is ApiError -> if (error.status == 401 || error.status == 403) "auth" else "error"; error is UnreadableRule -> "error"; else -> "offline" }
        val delay = min(LAST_DELAY, FIRST_DELAY * 2.0.pow(min(failures - 1, 20))) * (0.8 + random() * 0.4)
        retryAt = now() + maxOf(delay.toLong(), ((error as? ApiError)?.retryAfterSeconds ?: 0) * 1000)
    }
}

fun describe(error: Throwable): String = if (error is java.io.IOException) t("The server can’t be reached.") else error.message ?: error.javaClass.simpleName
