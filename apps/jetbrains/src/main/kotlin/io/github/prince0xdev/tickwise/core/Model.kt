package io.github.prince0xdev.tickwise.core

import com.google.gson.Gson
import com.google.gson.GsonBuilder
import com.google.gson.JsonArray
import com.google.gson.JsonElement
import com.google.gson.JsonObject
import com.google.gson.annotations.SerializedName

val GSON: Gson = GsonBuilder().serializeNulls().disableHtmlEscaping().create()

/** A heartbeat, as in the contract. It has no field for code, and none for lines credited to AI. */
data class Beat(
    val id: String,
    val entity: String,
    val type: String,
    val time: Double,
    val category: String,
    val project: String?,
    val branch: String?,
    val language: String?,
    val editor: String,
    val machine: String?,
    @SerializedName("is_write") val isWrite: Boolean,
    val lines: Int,
    @SerializedName("line_number") val line: Int,
    @SerializedName("cursor_position") val column: Int,
    @SerializedName("human_lines_changed") val human: Int,
    @SerializedName("unknown_lines_changed") val unknown: Int,
)

/** [path] is for exclusions, on this machine. It never leaves: only [beat] does, after masking. */
data class Entry(val path: String, val beat: Beat)

fun JsonElement?.obj(): JsonObject? = this?.takeIf { it.isJsonObject }?.asJsonObject
fun JsonElement?.list(): JsonArray = this?.takeIf { it.isJsonArray }?.asJsonArray ?: JsonArray()
fun JsonElement?.text(): String? = this?.takeIf { it.isJsonPrimitive }?.asString
fun JsonElement?.number(): Double? = this?.takeIf { it.isJsonPrimitive && it.asJsonPrimitive.isNumber }?.asDouble
fun JsonElement?.flag(): Boolean = this?.takeIf { it.isJsonPrimitive && it.asJsonPrimitive.isBoolean }?.asBoolean == true
fun json(vararg pairs: Pair<String, Any?>): JsonObject = JsonObject().apply { for ((name, value) in pairs) add(name, value as? JsonElement ?: GSON.toJsonTree(value)) }
