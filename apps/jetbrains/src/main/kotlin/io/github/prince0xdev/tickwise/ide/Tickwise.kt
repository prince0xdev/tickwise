package io.github.prince0xdev.tickwise.ide

import com.google.gson.JsonArray
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.ApplicationNamesInfo
import com.intellij.openapi.application.PathManager
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.diagnostic.logger
import com.intellij.openapi.project.ProjectManager
import com.intellij.openapi.util.Disposer
import com.intellij.util.concurrency.AppExecutorUtil
import com.intellij.util.net.JdkProxyProvider
import com.intellij.util.net.ssl.CertificateManager
import io.github.prince0xdev.tickwise.core.*
import java.net.InetAddress
import java.net.http.HttpClient
import java.nio.file.Files
import java.nio.file.Path
import java.time.Duration
import java.time.LocalDate
import java.time.ZoneId
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.TimeUnit

private const val REFRESH = 60_000L
private const val PRIVACY_AGE = 5 * 60_000L
private const val KEPT_BATCHES = 30

/** The heart of the plugin, shared by every window: queue, sending, reading the figures. */
@Service(Service.Level.APP)
class Tickwise : Disposable {
    private val folder = PathManager.getConfigDir().resolve("tickwise")
    private val pauseFile = folder.resolve("pause")
    private val snapshotFile = folder.resolve("snapshot.json")
    private val sentFile = folder.resolve("sent.json")
    private val network = AppExecutorUtil.createBoundedScheduledExecutorService("Tickwise", 1)
    private val listeners = CopyOnWriteArrayList<() -> Unit>()
    private val http by lazy {
        HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).proxy(JdkProxyProvider.getInstance().proxySelector).authenticator(JdkProxyProvider.getInstance().authenticator)
            .sslContext(CertificateManager.getInstance().sslContext).build()
    }

    val queue = Queue(folder)
    private val sender = Sender(queue, ::privacy, { client().sendBeats(it) }, ::remember)
    @Volatile private var key: String? = null
    @Volatile private var ready = false
    @Volatile private var masking: Pair<Privacy, Long>? = null
    @Volatile private var snapshot: JsonObject? = null
    @Volatile private var report: JsonObject? = null
    @Volatile private var readError: Pair<String, String>? = null

    val server: String get() = normalizeServer(Settings.get().server).orEmpty()
    val site: String get() = Settings.get().sites[server] ?: server
    val machine: String by lazy { runCatching { InetAddress.getLocalHost().hostName }.getOrDefault("") }
    val editor: String = ApplicationNamesInfo.getInstance().fullProductName
    val paused: Boolean get() = Files.exists(pauseFile)
    val measuring: Boolean get() = key != null && !paused
    val currentProjectId: String? get() = snapshot?.get("today").obj()?.get("current_project").obj()?.get("id").text()

    val watcher: Watcher

    init {
        watcher = Watcher(this)
        network.execute { loadKey(); snapshot = savedSnapshot(); cycle(true) }
        network.scheduleWithFixedDelay({ watcher.watchTasks(); cycle() }, 30, 30, TimeUnit.SECONDS)
    }

    override fun dispose() { network.shutdownNow() }

    /* Connection */

    fun transport(server: String, key: String?) = Client(server, key, http)
    private fun client(): Client {
        val current = key
        if (server.isEmpty() || current == null) throw ApiError(401, t("Connect Tickwise to your server first."))
        return transport(server, current)
    }
    private fun loadKey() { key = Keys.read(server); ready = true }

    /** This machine's exclusions add to the account's. Without the account's, nothing leaves. */
    private fun privacy(): Privacy {
        val known = masking?.takeIf { System.currentTimeMillis() - it.second < PRIVACY_AGE }?.first
            ?: Privacy.of(client().read("/me/privacy")).also { masking = it to System.currentTimeMillis() }
        return known.copy(exclude = known.exclude + Settings.get().exclude)
    }

    fun reconnect() = network.execute {
        loadKey()
        masking = null; report = null; readError = null; snapshot = savedSnapshot()
        cycle(true)
    }

    fun disconnect() = network.execute {
        Keys.write(server, null)
        Files.deleteIfExists(snapshotFile)
        reconnect()
    }

    fun setPaused(value: Boolean) {
        if (value) Files.writeString(pauseFile, "") else Files.deleteIfExists(pauseFile)
        changed()
    }

    fun <T> withKey(action: (server: String, key: String) -> T): T? = key?.let { action(server, it) }

    /* Sending and reading */

    fun refresh() = network.execute { cycle(true) }
    fun wakeUp() = network.execute { cycle() }

    private fun cycle(force: Boolean = false) {
        try {
            if (key == null || server.isEmpty()) return
            val before = queue.size
            sender.flush(force)
            val stale = (snapshot?.get("at").number() ?: 0.0) < System.currentTimeMillis() - REFRESH + 5_000
            if (force || queue.size < before || (stale && ApplicationManager.getApplication().isActive)) read()
        } catch (error: Exception) { logger<Tickwise>().warn(error) } finally { changed() }
    }

    private fun read() {
        try {
            val client = client()
            val today = client.today()
            val day = mapOf("from" to today["date"].text(), "to" to today["date"].text())
            val project = today["current_project"].obj()?.get("id").text()
            val next = json(
                "today" to today, "goals" to client.read("/goals", mapOf("active" to true))["data"], "timezone" to client.read("/me/settings")["timezone"],
                "ai" to client.read("/ai/summary", day), "sessions" to client.read("/ai/sessions", day)["data"], "files" to client.read("/stats/breakdown", day + ("by" to "file")),
                "at" to System.currentTimeMillis(),
            )
            // An extra detail: if it's missing, the other figures still show.
            if (project != null) runCatching { client.read("/stats/breakdown", day + mapOf("by" to "branch", "project_id" to project)) }.onSuccess { next.add("branches", it) }
            snapshot = next
            readError = null
            if (!paused) runCatching { nameSessions(client, next["sessions"].list()) } // Tried again at the next read.
            writePrivate(snapshotFile, GSON.toJson(json("server" to server, "snapshot" to next)))
        } catch (error: Exception) { readError = statusOf(error) to describe(error) }
    }

    /** Claude Code doesn't say its project. For its sessions started in a project open here, the plugin does. */
    private fun nameSessions(client: Client, sessions: JsonArray) {
        val folders = ProjectManager.getInstance().openProjects.filter { !it.isDisposed }.mapNotNull { it.basePath }.map(Path::of)
        val agent = ClaudeCode()
        for (session in sessions.mapNotNull { it.obj() }) {
            val id = session["external_id"].text() ?: continue
            if (session["tool"].text() != "claude_code" || session["project"].text() != null) continue
            for (folder in folders) {
                val root = findGit(folder)?.root ?: folder
                val start = listOf(folder, root).firstOrNull { agent.startedIn(it, id) } ?: continue
                val name = maskProject(start.toString(), relativeEntity(root.toString(), null), privacy()) ?: continue
                client.request("PUT", "/ai/sessions", body = mapOf("external_id" to id, "tool" to "claude_code", "started_at" to session["started_at"].text(), "project" to name))
                break
            }
        }
    }

    private fun statusOf(error: Exception) = if (error is ApiError) (if (error.status == 401 || error.status == 403) "auth" else "error") else "offline"

    private fun savedSnapshot(): JsonObject? = runCatching { JsonParser.parseString(Files.readString(snapshotFile)).obj() }.getOrNull()?.takeIf { it["server"].text() == server }?.get("snapshot").obj()

    fun loadReport(days: Int, project: String?) = network.execute {
        try {
            val to = LocalDate.now(zone())
            val period = mapOf("from" to to.minusDays(days - 1L), "to" to to)
            val query = period + ("project_id" to project)
            val client = client()
            report = json(
                "days" to days, "project" to project, "summary" to client.read("/stats/summary", query + ("compare" to true)), "timeline" to client.read("/stats/timeline", query + ("interval" to "day")),
                "projects" to client.read("/stats/breakdown", period + ("by" to "project")), "languages" to client.read("/stats/breakdown", query + ("by" to "language")),
            )
        } catch (error: Exception) { readError = statusOf(error) to describe(error) }
        changed()
    }

    /** What was sent recently, word for word, after masking. */
    private fun sent(): JsonArray = runCatching { JsonParser.parseString(Files.readString(sentFile)).asJsonArray }.getOrElse { JsonArray() }
    private fun remember(batch: JsonObject) {
        val kept = JsonArray().apply { add(batch); sent().take(KEPT_BATCHES - 1).forEach(::add) }
        writePrivate(sentFile, GSON.toJson(kept))
    }

    fun log(): String {
        val rules = masking?.first
        val waiting = if (rules == null) emptyList() else queue.first(20).mapNotNull { runCatching { mask(it, rules.copy(exclude = rules.exclude + Settings.get().exclude)) }.getOrNull() }
        return com.google.gson.GsonBuilder().setPrettyPrinting().serializeNulls().disableHtmlEscaping().create()
            .toJson(json("en_attente" to json("nombre" to queue.size, "apercu" to waiting), "envois" to sent()))
    }

    fun diagnostic(version: String, ide: String): String {
        fun check(action: () -> Unit): String { val start = System.currentTimeMillis(); return try { action(); t("yes, in {0} ms", System.currentTimeMillis() - start) } catch (error: Exception) { t("no: {0}", describe(error)) } }
        val at = snapshot?.get("at").number()
        val wait = sender.retryAt - System.currentTimeMillis()
        return listOf(
            t("# Tickwise diagnostics"), "", t("- Extension: {0}", version), t("- IDE: {0}", ide), t("- State: {0}", label(status())), t("- Server: {0}", server.ifEmpty { t("none") }),
            t("- Server reachable: {0}", if (server.isEmpty()) t("no: no address") else check { transport(server, null).request("GET", "/health") }),
            t("- Key accepted: {0}", if (key == null) t("no: no key") else check { client().today() }),
            t("- Waiting uploads: {0}", queue.size), t("- Last error: {0}", message().ifEmpty { t("no error") }),
            t("- Next attempt: {0}", if (wait > 0) t("in {0} s", (wait + 999) / 1000) else t("as soon as possible")),
            t("- Last read: {0}", at?.let { java.time.Instant.ofEpochMilli(it.toLong()).atZone(ZoneId.systemDefault()).toLocalDateTime().withNano(0).toString().replace('T', ' ') } ?: t("never")), "",
            t("This report doesn’t contain your key. Read it before sharing: it includes your server’s address."),
        ).joinToString("\n")
    }

    /* Display */

    fun status(): String = when {
        !ready -> "loading"
        key == null -> "setup"
        paused -> "paused"
        sender.state != "ok" -> sender.state
        else -> readError?.first ?: if (snapshot == null) "loading" else "ok"
    }

    private fun message() = sender.message.ifEmpty { readError?.second.orEmpty() }
    private fun zone(): ZoneId = runCatching { ZoneId.of(snapshot?.get("timezone").text()) }.getOrDefault(ZoneId.systemDefault())

    /** Time measured here since the last upload. It adds to the last known total. */
    private fun extraSeconds(): Double { val zone = zone(); val day = LocalDate.now(zone); return secondsOf(queue.entries().map { it.beat.time }.filter { dayOf(it, zone) == day }) }

    /** Yesterday isn't today: a total from another day is never shown. */
    private fun current(): JsonObject? = snapshot?.takeIf { it["today"].obj()?.get("date").text() == LocalDate.now(zone()).toString() }

    fun state(): JsonObject = json(
        "status" to status(), "message" to message(), "pending" to queue.size, "extraSeconds" to extraSeconds(), "layout" to cleanLayout(runCatching { JsonParser.parseString(Settings.get().layout) }.getOrNull()),
        "snapshot" to current(), "report" to report, "now" to System.currentTimeMillis(),
    )

    private fun todaySeconds() = (current()?.get("today").obj()?.get("totals").obj()?.get("human_seconds").number() ?: 0.0) + extraSeconds()

    fun barText(): String = when (status()) {
        "setup" -> t("Connect Tickwise")
        "auth" -> t("Reconnect Tickwise")
        "loading" -> "Tickwise"
        "paused" -> t("{0} paused", formatDuration(todaySeconds()))
        else -> formatDuration(todaySeconds())
    }

    fun tooltip(): String {
        val status = status(); val totals = current()?.get("today").obj()?.get("totals").obj()
        return listOfNotNull(
            if (status == "setup") null else t("{0} of coding today", formatDuration(todaySeconds())),
            totals?.let { t("Agents: {0}, {1} estimated", formatDuration(it["agent_seconds"].number() ?: 0.0), formatUsd(it["ai_cost_usd"].number() ?: 0.0)) },
            label(status) + message().let { if (it.isEmpty() || status == "ok" || status == "paused") "" else ". $it" },
            queue.size.takeIf { it > 0 }?.let { t("{0} upload{1} waiting on this computer", it, if (it > 1) "s" else "") },
        ).joinToString("\n")
    }

    private fun label(status: String) = when (status) {
        "setup" -> t("not connected yet"); "loading" -> t("first read in progress"); "ok" -> t("up to date"); "offline" -> t("offline, nothing is lost")
        "error" -> t("the server returned an error"); "auth" -> t("the key was refused"); else -> t("paused")
    }

    /** [action] is called on the UI thread, on every new state. */
    fun onChange(parent: Disposable, action: () -> Unit) {
        listeners += action
        Disposer.register(parent) { listeners -= action }
    }
    fun changed() = ApplicationManager.getApplication().invokeLater({ listeners.forEach { it() } }, com.intellij.openapi.application.ModalityState.any())

    companion object { fun get(): Tickwise = service() }
}
