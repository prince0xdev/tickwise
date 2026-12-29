package io.github.prince0xdev.tickwise.core

import com.google.gson.JsonElement
import com.google.gson.JsonNull
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import java.net.URI
import java.net.URLEncoder
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.time.Duration

class ApiError(val status: Int, message: String, val retryAfterSeconds: Long? = null) : Exception(message)

fun interface Transport { fun send(request: HttpRequest): HttpResponse<String> }

/** API client. Redirects are never followed: the key would go to another server. */
class Client(private val server: String, private val key: String?, private val transport: Transport) {
    constructor(server: String, key: String?, http: HttpClient) : this(server, key, Transport { http.send(it, HttpResponse.BodyHandlers.ofString()) })

    fun request(method: String, path: String, query: Map<String, Any?> = emptyMap(), body: Any? = null): JsonElement {
        val search = query.filterValues { it != null }.entries.joinToString("&") { (name, value) -> "$name=${URLEncoder.encode(value.toString(), Charsets.UTF_8)}" }
        val request = HttpRequest.newBuilder(URI("$server/api/v1$path${if (search.isEmpty()) "" else "?$search"}"))
            .timeout(Duration.ofSeconds(10)).version(HttpClient.Version.HTTP_1_1).header("Accept", "application/json").header("Accept-Language", Texts.code)
        key?.let { request.header("X-API-Key", it) }
        if (body != null) request.header("Content-Type", "application/json")
        val response = transport.send(request.method(method, body?.let { HttpRequest.BodyPublishers.ofString(GSON.toJson(it)) } ?: HttpRequest.BodyPublishers.noBody()).build())
        val content = runCatching { JsonParser.parseString(response.body()) }.getOrNull()
        if (response.statusCode() !in 200..299) {
            val problem = content.obj()
            throw ApiError(
                response.statusCode(), problem?.get("detail").text() ?: problem?.get("title").text() ?: t("L’API a répondu {0}.", response.statusCode()),
                response.headers().firstValue("Retry-After").orElse(null)?.toLongOrNull()?.takeIf { it > 0 },
            )
        }
        if (response.statusCode() == 204) return JsonNull.INSTANCE
        return content ?: throw ApiError(response.statusCode(), t("Cette adresse ne répond pas comme un serveur Tickwise."))
    }

    fun read(path: String, query: Map<String, Any?> = emptyMap()): JsonObject =
        request("GET", path, query).obj() ?: throw ApiError(200, t("Cette adresse ne répond pas comme un serveur Tickwise."))
    fun today() = read("/stats/today")
    fun sendBeats(beats: List<Beat>) = request("POST", "/heartbeats/batch", body = mapOf("heartbeats" to beats)).obj() ?: JsonObject()
}

private val LOCAL = Regex("""^(localhost|127\.0\.0\.1|\[::1]|.+\.localhost)$""")

/** Cleans the typed address. `null` if it can't be used. */
fun normalizeServer(input: String): String? {
    val text = input.trim()
    if (text.isEmpty()) return null
    val url = runCatching { URI(if (Regex("^https?://", RegexOption.IGNORE_CASE).containsMatchIn(text)) text else "https://$text") }.getOrNull() ?: return null
    val host = url.host ?: return null
    if (url.rawUserInfo != null) return null
    return ("${url.scheme.lowercase()}://${host.lowercase()}${if (url.port >= 0) ":${url.port}" else ""}${url.rawPath.orEmpty()}").trimEnd('/').removeSuffix("/api/v1")
}

/** True if the key would travel unencrypted over a network. */
fun isInsecure(server: String): Boolean = URI(server).let { it.scheme == "http" && !LOCAL.matches(it.host.orEmpty()) }

/** Approval page, with the code already filled in. Refuses anything that isn't a web page. */
fun approvalUrl(verificationUri: String, code: String): String {
    val url = runCatching { URI(verificationUri) }.getOrNull()
    if (url == null || url.scheme !in listOf("http", "https") || url.host == null) throw IllegalArgumentException(t("L’adresse d’approbation du serveur est invalide."))
    val query = listOfNotNull(url.rawQuery, "code=${URLEncoder.encode(code, Charsets.UTF_8)}").joinToString("&")
    return "${url.scheme}://${url.rawAuthority}${url.rawPath.orEmpty().ifEmpty { "/" }}?$query"
}

fun originOf(address: String): String = URI(address).let { "${it.scheme}://${it.rawAuthority}" }
