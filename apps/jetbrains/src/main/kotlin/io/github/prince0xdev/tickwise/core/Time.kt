package io.github.prince0xdev.tickwise.core

import java.text.NumberFormat
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.util.Currency
import kotlin.math.max
import kotlin.math.roundToLong

private const val IDLE_SECONDS = 15 * 60.0

/** Measured time: the gap between two heartbeats counts if it is 15 minutes or less. */
fun secondsOf(times: List<Double>): Double = times.sorted().zipWithNext { a, b -> (b - a).takeIf { it <= IDLE_SECONDS } ?: 0.0 }.sum()

fun dayOf(seconds: Double, zone: ZoneId): LocalDate = Instant.ofEpochMilli((seconds * 1000).toLong()).atZone(zone).toLocalDate()

/** 16,320 s becomes "4h 32m", or "4 h 32" in French. */
fun formatDuration(seconds: Double): String {
    val minutes = (max(0.0, seconds) / 60).roundToLong()
    val rest = (minutes % 60).toString().padStart(2, '0')
    return if (minutes < 60) "$minutes\u00a0min" else if (Texts.english) "${minutes / 60}h\u00a0${rest}m" else "${minutes / 60}\u00a0h\u00a0$rest"
}

fun formatUsd(value: Double): String = NumberFormat.getCurrencyInstance(Texts.locale).apply { currency = Currency.getInstance("USD") }.format(value).replace(Regex("\\\$US|US\\\$|USD"), "\\$")
