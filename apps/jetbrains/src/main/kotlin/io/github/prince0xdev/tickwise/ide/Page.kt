package io.github.prince0xdev.tickwise.ide

import com.intellij.ide.ui.LafManagerListener
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.editor.colors.EditorColorsManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Disposer
import com.intellij.ui.ColorUtil
import com.intellij.ui.JBColor
import com.intellij.ui.components.JBLabel
import com.intellij.ui.jcef.JBCefApp
import com.intellij.ui.jcef.JBCefBrowser
import com.intellij.ui.jcef.JBCefBrowserBase
import com.intellij.ui.jcef.JBCefJSQuery
import com.intellij.util.ui.JBUI
import com.intellij.util.ui.UIUtil
import io.github.prince0xdev.tickwise.core.GSON
import io.github.prince0xdev.tickwise.core.PageMessage
import io.github.prince0xdev.tickwise.core.Texts
import io.github.prince0xdev.tickwise.core.parseMessage
import io.github.prince0xdev.tickwise.core.t
import java.awt.Color
import java.security.SecureRandom
import java.util.Base64
import javax.swing.JComponent
import javax.swing.SwingConstants
import javax.swing.UIManager

/** The six widgets: the same page as in VS Code, in the IDE's colours. It can't make any request. */
class Page(private val project: Project, private val full: Boolean, parent: Disposable) {
    val component: JComponent

    init {
        if (!JBCefApp.isSupported()) {
            component = JBLabel("<html><center>${t("Cet IDE ne peut pas afficher les widgets ici. Ton temps est quand même mesuré : ouvre le site pour le voir.")}</center></html>", SwingConstants.CENTER).apply { border = JBUI.Borders.empty(16) }
        } else {
            val browser = JBCefBrowser().also { Disposer.register(parent, it) }
            val query = JBCefJSQuery.create(browser as JBCefBrowserBase).also { Disposer.register(browser, it) }
            query.addHandler { text -> ApplicationManager.getApplication().invokeLater { answer(text, browser) }; null }
            browser.setOpenLinksInExternalBrowser(true)
            browser.loadHTML(html(query))
            component = browser.component
            Tickwise.get().onChange(browser) { push(browser) }
            ApplicationManager.getApplication().messageBus.connect(browser).subscribe(LafManagerListener.TOPIC, LafManagerListener {
                run(browser, "for (const [name, value] of Object.entries(${GSON.toJson(theme())})) document.documentElement.style.setProperty(name, value);")
            })
        }
    }

    private fun run(browser: JBCefBrowser, script: String) = browser.cefBrowser.executeJavaScript(script, browser.cefBrowser.url, 0)
    private fun push(browser: JBCefBrowser) = run(browser, "window.postMessage(${GSON.toJson(Tickwise.get().state())}, '*');")

    private fun answer(text: String, browser: JBCefBrowser) {
        when (val message = parseMessage(text)) {
            PageMessage.Ready -> push(browser)
            is PageMessage.Layout -> { Settings.get().layout = GSON.toJson(message.value); Tickwise.get().changed() }
            is PageMessage.Report -> Tickwise.get().loadReport(message.days, message.project)
            is PageMessage.Command -> Commands.run(message.name, project)
            null -> Unit
        }
    }

    private fun html(query: JBCefJSQuery): String {
        val nonce = ByteArray(18).also(SecureRandom()::nextBytes).let(Base64.getUrlEncoder()::encodeToString)
        val variables = theme().entries.joinToString("") { (name, value) -> "$name:$value;" }
        return """<!DOCTYPE html>
<html lang="${Texts.code}">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-$nonce'; script-src 'nonce-$nonce'; base-uri 'none'; form-action 'none'">
<style nonce="$nonce">:root{$variables} html{color-scheme:${if (ColorUtil.isDark(UIUtil.getPanelBackground())) "dark" else "light"}} body{background:var(--vscode-sideBar-background)} ::-webkit-scrollbar{width:10px} ::-webkit-scrollbar-thumb{background:color-mix(in srgb,var(--vscode-foreground) 28%,transparent);border:2px solid transparent;border-radius:5px;background-clip:padding-box} ::-webkit-scrollbar-track{background:transparent}</style>
<style nonce="$nonce">${asset("webview.css")}</style>
<title>Tickwise</title>
</head>
<body class="${if (full) "full" else "side"}${if (contrast()) " vscode-high-contrast" else ""}" data-editor="${Tickwise.get().editor.replace("\"", "").replace("<", "")}">
<main id="app"></main>
<p id="live" role="status" aria-live="polite" class="hidden-text"></p>
<script nonce="$nonce">window.acquireVsCodeApi = () => ({ postMessage: (message) => { const text = JSON.stringify(message); ${query.inject("text")} } });</script>
<script nonce="$nonce">${asset("webview.js")}</script>
</body>
</html>"""
    }

    private fun asset(name: String) = checkNotNull(javaClass.getResourceAsStream("/webview/$name")) { name }.use { it.readBytes().toString(Charsets.UTF_8) }
    private fun contrast() = UIManager.getLookAndFeel()?.name.orEmpty().contains("contrast", ignoreCase = true)

    /** The theme's colours, under the names the page knows. Orange and blue keep their meaning: you, your agents. */
    private fun theme(): Map<String, String> {
        fun css(color: Color) = if (color.alpha == 255) "#${ColorUtil.toHex(color)}" else "rgba(${color.red},${color.green},${color.blue},${color.alpha / 255.0})"
        fun named(name: String, fallback: Color) = css(JBColor.namedColor(name, fallback))
        val text = UIUtil.getLabelForeground(); val panel = UIUtil.getPanelBackground(); val border = JBColor.border()
        val font = UIUtil.getLabelFont()
        return mapOf(
            "--vscode-foreground" to css(text), "--vscode-descriptionForeground" to css(ColorUtil.mix(panel, text, 0.7)), "--vscode-icon-foreground" to css(text), "--vscode-errorForeground" to css(UIUtil.getErrorForeground()),
            "--vscode-sideBar-background" to css(if (full) EditorColorsManager.getInstance().globalScheme.defaultBackground else panel), "--vscode-editor-background" to css(if (full) EditorColorsManager.getInstance().globalScheme.defaultBackground else panel),
            "--vscode-editorWidget-background" to css(panel), "--vscode-widget-border" to css(border), "--vscode-contrastBorder" to if (contrast()) css(text) else "transparent",
            "--vscode-button-background" to named("Button.default.startBackground", JBColor(0x3574F0, 0x3574F0)), "--vscode-button-hoverBackground" to named("Button.default.endBackground", JBColor(0x3369D6, 0x366ACE)),
            "--vscode-button-foreground" to named("Button.default.foreground", JBColor.WHITE), "--vscode-button-border" to "transparent",
            "--vscode-button-secondaryBackground" to named("ActionButton.hoverBackground", JBColor(0xDFE1E5, 0x4E5157)), "--vscode-button-secondaryHoverBackground" to named("ActionButton.pressedBackground", JBColor(0xC9CCD6, 0x5A5D63)),
            "--vscode-button-secondaryForeground" to css(text), "--vscode-toolbar-hoverBackground" to named("ActionButton.hoverBackground", JBColor(0xDFE1E5, 0x4E5157)),
            "--vscode-focusBorder" to named("Component.focusedBorderColor", JBColor(0x3574F0, 0x3574F0)), "--vscode-dropdown-background" to named("ComboBox.background", panel), "--vscode-dropdown-foreground" to css(text), "--vscode-dropdown-border" to named("Component.borderColor", border),
            "--vscode-inputValidation-warningBackground" to named("Banner.warningBackground", JBColor(0xFFFAEB, 0x3D3223)), "--vscode-inputValidation-warningBorder" to named("Banner.warningBorderColor", JBColor(0xFED277, 0x5E4D33)),
            "--vscode-charts-orange" to css(JBColor(0xE04A12, 0xFF7A45)), "--vscode-charts-blue" to css(JBColor(0x0F7FB5, 0x4DB3E6)),
            "--vscode-font-family" to "'${font.family.replace("'", "")}', system-ui, sans-serif", "--vscode-font-size" to "${font.size}px", "--vscode-font-weight" to "400",
            "--vscode-editor-font-family" to "'${EditorColorsManager.getInstance().globalScheme.editorFontName.replace("'", "")}', monospace",
        )
    }
}
