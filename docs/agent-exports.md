# What AI agents can measure

Before Tickwise links an agent, we check what the agent sends, and above all what else leaves with it. This page keeps the answers. Last checked: 30 December 2026.

| Agent | Can it send only numbers? | Verdict |
| --- | --- | --- |
| Claude Code, Codex | Yes | Linked by the VS Code extension and the JetBrains plugin |
| GitHub Copilot CLI | Yes, with the variables below | Started and measured by the VS Code extension and the JetBrains plugin |
| Copilot in VS Code | Not confirmed | Wait: its traces name the repository and the branch |
| Gemini CLI | No | Don't link it: the account's email is on every measurement |
| Cursor | It has no OpenTelemetry export that we could find | Needs its own small program, not tried |

## How we tested

Claude Code, Copilot CLI and Gemini CLI really ran, on Linux, in a throwaway project, with a fake model on the same computer. No real account was used: for Gemini CLI, a made-up email was put where it remembers the signed-in Google account. The fake model asked each agent to run a command and to write a file. Then we searched everything they sent for the prompt, the command, the code, the answer, the file name, the repository, the branch and the email.

The Copilot in VS Code and Cursor parts come from reading only.

## Claude Code 2.1.358

It ran twice: once with `claude -p`, once in its normal screen with someone typing. Secret words were put in the prompt, the code, a command, a file name, the branch and the answer. None of them left.

Only its **metrics** are linked. Its **logs** add nothing we need, and they are where prompts, answers and commands go if someone turns on an `OTEL_LOG_…` option.

```bash
CLAUDE_CODE_ENABLE_TELEMETRY=1
OTEL_METRICS_EXPORTER=otlp
OTEL_EXPORTER_OTLP_METRICS_PROTOCOL=http/json
OTEL_EXPORTER_OTLP_METRICS_ENDPOINT=https://tickwise.example.com/api/v1/otlp/v1/metrics
OTEL_EXPORTER_OTLP_METRICS_HEADERS=X-API-Key=tw_…
OTEL_METRICS_INCLUDE_ACCOUNT_UUID=false
```

- Every name says `METRICS`. With the general `OTEL_EXPORTER_OTLP_HEADERS`, the key would also go to any other export the person has.
- Its documentation says the account's email (`user.email`) is sent when it's known, and gives no setting to remove it. We didn't see it, because no real account was used. The server must not store it.
- Its documentation also says that names of agents and skills can be sent.

| We need | What it gives |
| --- | --- |
| Session | `session.id`, on every measurement |
| Tokens | `claude_code.token.usage`, by `type`: `input`, `output`, `cacheRead`, `cacheCreation`. Input doesn't contain the cached tokens |
| Model | `model`, on the tokens, the cost and the lines |
| Cost | `claude_code.cost.usage`, in dollars. It's an estimate |
| Agent time | `claude_code.active_time.total` of type `cli`, in seconds. The type `user` is the person in the terminal: never count it as agent time |
| Lines | `claude_code.lines_of_code.count`, `added` and `removed` |
| Project | Not in the metrics |
| End of a session | Not in the metrics. The test server ends a session after five minutes without news |

Each export holds only what is new since the last one: add them up. Small side tasks, such as naming the session, have `query_source=auxiliary`: they count, but may use another model. `readClaudeUsage` in `packages/core/src/claude.ts` does all this.

**The project comes from the extension.** Claude Code keeps each session in a file named after it, in a folder named after the project. When the server lists a session without a project, the extension checks if that file exists for the folder open in the editor, then sends the project's name with `PUT /ai/sessions`. It never opens the file, which holds the conversation. Masking and exclusions apply. A session started in a subfolder, or in a folder not open in the editor, stays without a project.

Source: [Claude Code, monitoring usage](https://code.claude.com/docs/en/monitoring-usage), and our test.

## GitHub Copilot CLI 1.0.129

It sends OpenTelemetry over HTTP, in JSON by default, and accepts our `X-API-Key` header. Without the content options, no prompt, command, code, answer or file name left.

Its **traces** name the repository, its owner, the branch and the commit, even with content turned off. Our masking can't reach them. Its **metrics** name none of these. So only the metrics should be linked:

```bash
COPILOT_OTEL_ENABLED=true
OTEL_EXPORTER_OTLP_METRICS_ENDPOINT=https://tickwise.example.com/api/v1/otlp/v1/metrics
OTEL_EXPORTER_OTLP_HEADERS=X-API-Key=tw_…
```

- Never set `OTEL_EXPORTER_OTLP_ENDPOINT`: the traces would leave too, even with `OTEL_TRACES_EXPORTER=none`.
- The metrics endpoint is not in the documentation we read. Check it again when Copilot changes.
- Copilot removes these variables before it runs a command: neither the key nor the address reached the programs it started.
- Each measurement names the server of the model (`server.address`). With your own model, that is its address.
- We found no setting for the address, only these variables. Other tools, such as Claude Code, read the `OTEL_…` ones too: set them for the `copilot` command alone, not for the whole session. That is why the extension starts Copilot in its own terminal, and writes nothing on disk.

| We need | What it gives |
| --- | --- |
| Tokens | `gen_ai.client.inference.usage.input_tokens`, `.output_tokens`, `.cache_read.input_tokens`. Input already contains the cached tokens |
| Model | `gen_ai.response.model` |
| Agent time | `gen_ai.invoke_agent.duration`, in seconds |
| Lines | `github.copilot.code.lines_added` and `lines_removed` |
| Session, project | Not in the metrics |
| Cost | Not in the metrics. To estimate from the tokens |

The numbers add up from the start of each process (`service.instance.id`): two exports of the same process must not be added together. `copilotSince` in `packages/core/src/copilot.ts` works out what is new.

Source: [GitHub's OpenTelemetry reference](https://docs.github.com/en/copilot/reference/enterprise-administrators/opentelemetry-reference).

## Copilot in VS Code

Not tried. According to its documentation, it is off by default, and neither prompts, answers nor tool arguments are sent unless you ask. But its traces carry the repository's address, the branch and the commit. The header with the key can't go in the user's settings, only in an environment variable. The documentation doesn't say how to send metrics without traces.

Source: [VS Code, monitor agent usage](https://code.visualstudio.com/docs/agents/guides/monitoring-agents).

## Gemini CLI 0.74.1

It sends OpenTelemetry over HTTP in JSON, and accepts our header, all from `~/.gemini/settings.json`. The numbers are good: tokens by model and type, durations, lines, session.

It can't be linked as it is:

- **The email of the Google account is on every measurement and every log** (`user.email`). We found no setting to remove it.
- **There is one address for metrics, logs and traces.** They can't be separated.
- **Prompts are in the logs by default.** `logPrompts` must be set to `false`.
- **Even then, `gemini -p "…"` sends the prompt**, because the whole command line describes the process. The computer's name and the user's name are there too.

A filter on the person's computer could remove all this. That would be a program to keep running, so it isn't planned.

Source: [Gemini CLI telemetry](https://geminicli.com/docs/cli/telemetry/), its published code, and our test.

## Cursor

Not tried. We found no OpenTelemetry export. Cursor can run a program at certain moments ([hooks](https://cursor.com/docs/hooks)). It gives that program the conversation, the model, the folders, the account's email and the path of the full transcript. Such a program would have to keep the numbers and drop everything else. Token counts are only described [in the forum](https://forum.cursor.com/t/cursor-cli-omits-beforesubmitprompt-afteragentresponse-and-stop-hooks-loses-token-usage-and-emits-inconsistent-generation-id-values/169059), and seem to be missing for subagents.

If you use Cursor, a real test would help: see [issue 24](https://github.com/prince0xdev/tickwise/issues/24).

## En français

Avant de relier un agent, on vérifie ce qu'il envoie. **Claude Code** : seules ses mesures sont reliées, jamais ses journaux. Il ne dit pas son projet : l'extension le trouve par le nom du fichier de la session, sans jamais l'ouvrir. **Copilot CLI** peut n'envoyer que des nombres, avec les variables ci-dessus : l'extension VS Code le démarre dans son propre terminal, sans écrire la clé sur le disque. Ses traces donnent le dépôt et la branche, donc on ne les relie pas. **Gemini CLI** met l'email du compte sur chaque mesure et ne sait pas séparer les mesures des journaux : on ne le relie pas. **Cursor** et **Copilot dans VS Code** n'ont pas été essayés.
