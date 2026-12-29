package io.github.prince0xdev.tickwise.core

import com.google.gson.JsonElement
import com.google.gson.JsonObject
import com.google.gson.JsonParser

val WIDGETS = listOf("today", "project", "agents", "goals", "rhythm", "languages")
val PAGE_COMMANDS = setOf("connect", "resume", "goal", "open", "site", "project", "journal", "linkAgent", "refresh")

/** Repairs an old or damaged layout: every widget appears once, unknown ones go. */
fun cleanLayout(value: JsonElement?): JsonObject {
    val list = { name: String -> value.obj()?.get(name).list().mapNotNull { it.text() }.filter { it in WIDGETS }.distinct() }
    val order = list("order")
    return json("order" to order + (WIDGETS - order.toSet()), "hidden" to list("hidden"), "collapsed" to list("collapsed"))
}

sealed interface PageMessage {
    data object Ready : PageMessage
    data class Layout(val value: JsonObject) : PageMessage
    data class Report(val days: Int, val project: String?) : PageMessage
    data class Command(val name: String) : PageMessage
}

/** The page isn't trusted: any unexpected message is dropped. */
fun parseMessage(text: String): PageMessage? {
    val message = runCatching { JsonParser.parseString(text) }.getOrNull().obj() ?: return null
    return when (message["type"].text()) {
        "ready" -> PageMessage.Ready
        "layout" -> PageMessage.Layout(cleanLayout(message["layout"]))
        "report" -> message["days"].number()?.toInt()?.takeIf { it == 7 || it == 30 }?.let { days -> PageMessage.Report(days, message["project"].text()?.takeIf { Regex("(?i)^[0-9a-f-]{36}$").matches(it) }) }
        "command" -> message["command"].text()?.takeIf { it in PAGE_COMMANDS }?.let(PageMessage::Command)
        else -> null
    }
}
