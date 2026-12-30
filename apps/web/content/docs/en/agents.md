# Link an AI agent

A linked agent sends its own numbers to your server: sessions, tokens, models and durations. You link it from VS Code or from a JetBrains IDE.

## What works today

| Agent | How | What you get |
| --- | --- | --- |
| Claude Code | "Link an agent" | Sessions, projects, tokens, models, durations, lines, cost |
| Codex | "Link an agent" | Tokens, models, durations |
| GitHub Copilot CLI | Started by the extension | Tokens, models, durations, lines |
| Gemini CLI | Not linked | It puts your account's email on every measurement |
| Cursor, Copilot in VS Code | Not yet | [Your help is welcome](https://github.com/prince0xdev/tickwise/issues/24) |

> These links were tried with the test server and with fake models, not yet with real accounts.

## Claude Code and Codex

1. Run "Tickwise: Link an agent" and choose the agent.
2. Read what will be added to its settings file, then accept.
3. Restart the agent.

The extension writes your Tickwise key in that file, readable only by you. It warns you first if an existing export would be replaced. Only numbers are linked, never the logs, where prompts and commands can be. Your other settings don't change.

To undo it, run the same command again.

Linked Claude Code with version 0.1.0-preview.1? Link it again: that version also linked its logs.

## GitHub Copilot CLI

Copilot has no settings file for this. So the extension starts it for you, in its own terminal, with the right variables. Your key isn't written to any file.

A Copilot started elsewhere isn't measured.

## Time without a project

No agent says which project it works on. For Claude Code, the extension finds it: the name of the session's file is enough, and that file is never opened. Start Claude Code in the folder that is open in your editor. The project's name follows your masking choices.

The time of Codex and Copilot CLI shows up without a project.

## Agent time and calendar time

Three agents that work together for one hour make 3 hours of agent time, but 1 hour on the calendar. Tickwise shows both, and never adds them to your own time.

## The cost is an estimate

Tickwise multiplies the tokens by the model's known price that day. Your real bill can differ, for example if you pay a subscription.
