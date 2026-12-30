package io.github.prince0xdev.tickwise.ide

import com.intellij.execution.configurations.GeneralCommandLine
import com.intellij.execution.configurations.PtyCommandLine
import com.intellij.execution.executors.DefaultRunExecutor
import com.intellij.execution.process.KillableProcessHandler
import com.intellij.execution.ui.RunContentDescriptor
import com.intellij.execution.ui.RunContentManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.ui.Messages
import com.intellij.terminal.TerminalExecutionConsole
import com.intellij.util.EnvironmentUtil
import com.intellij.util.io.BaseOutputReader
import io.github.prince0xdev.tickwise.core.Copilot
import io.github.prince0xdev.tickwise.core.t

/** Copilot CLI in its own terminal, in the Run window. The key is in this process only: no run configuration keeps it. */
object CopilotRun {
    fun start(project: Project, server: String) {
        // The IDE reads the person's shell: on macOS, an app doesn't get their PATH otherwise.
        val env = EnvironmentUtil.getEnvironmentMap()
        val path = Copilot.find(env) ?: throw IllegalStateException(t("Copilot CLI wasn’t found. Install it, check that “copilot” works in a terminal, then restart the IDE."))
        // The key comes early: a long text scrolls in this window.
        val detail = listOf(
            t("Copilot will send its tokens, models, durations and line counts to {0}, along with a few technical measurements. No prompts, no commands, no code.", server),
            t("Only the Copilot started here is measured. Your Tickwise key stays in this terminal and isn’t written to any file."),
            t("Copilot doesn’t say which project it’s working on, so its time will show up without a project."),
        ).joinToString("\n\n")
        if (Messages.showDialog(project, detail, t("Start Copilot CLI and measure it?"), arrayOf(t("Start"), Messages.getCancelButton()), 0, null) != 0) return

        val wanted = Tickwise.get().withKey { current, key -> Copilot.environment(current, key, env) } ?: return
        val line = PtyCommandLine(Copilot.command(path, env)).withConsoleMode(false).withInitialColumns(120)
            .withParentEnvironmentType(GeneralCommandLine.ParentEnvironmentType.NONE).withEnvironment(wanted + ("TERM" to "xterm-256color")).withWorkDirectory(project.basePath)
        val process = object : KillableProcessHandler(line) {
            override fun readerOptions(): BaseOutputReader.Options = BaseOutputReader.Options.forTerminalPtyProcess()
        }
        val console = TerminalExecutionConsole(project, process)
        RunContentManager.getInstance(project).showRunContent(DefaultRunExecutor.getRunExecutorInstance(), RunContentDescriptor(console, process, console.component, "Copilot · Tickwise"))
        process.startNotify()
    }
}
