# Roadmap

English | [Français](ROADMAP.fr.md)

Every planned feature, version by version. Last updated: 30 December 2026.

We move to the next version when its exit criterion is met, not on a date. A feature is delivered when its "Done when" is verified with the real server. The full specification is in [docs/specification.md](docs/specification.md) and the detailed progress in [docs/status.md](docs/status.md).

## Where we are

**Works today, with sample data or the test server**

- The website: every screen planned up to v1.0.
- The extensions for VS Code, JetBrains IDEs, Neovim and browsers.
- Linking Claude Code, Codex and Copilot CLI.
- Sending from the plugins made for WakaTime, in other editors.
- This documentation, in English and French.

**In progress**

- The Laravel API v0.1, by another developer. Its code isn't in this repository yet.

**What you can't do yet**

- Track your own time: nothing stores real data before the API.
- Install an extension from a store: you download its file from the [versions page](https://github.com/prince0xdev/tickwise/releases).
- Host a complete Tickwise.

## How to read the statuses

A feature that needs the API never counts as done before the real server exists, even if its screen is ready.

| Status | Meaning |
| --- | --- |
| 🟢 Done | Works without the API |
| 🟡 Built, waiting for the API | The client side is built and runs on sample data or the test server |
| 🟠 Partial | Some of the client side is missing too, as noted |
| ⚪ To do | Not started |

**Next step: the v0.1 API, 46 routes of the [contract](packages/contract/openapi.yaml).** It unblocks everything else.

## v0.1: the foundation

| Feature | Done when | Status |
| --- | --- | --- |
| Account and API key | You sign in by email or GitHub, then create and revoke a key | 🟡 |
| VS Code extension | Time shows up after pasting the key, with no other setting | 🟡 |
| Receiving heartbeats | Single and batch sending work; a duplicate counts once | 🟡 |
| Offline mode | A day without network syncs with no loss | 🟡 |
| Dashboard | Today, 7 days, 30 days or free dates; full history | 🟡 |
| Breakdowns | Projects, languages, editors, machines, branches, files, categories | 🟡 |
| Project page | Time, and the most worked-on branches and files | 🟡 |
| Privacy | File, folder, branch and project names can be masked before sending | 🟡 |
| Self-hosting | `docker compose up` gives a usable instance | 🟠 Starts the website and the test server, which keeps no data |
| WakaTime clients: sending | Existing clients send their time and read today's total after changing the API URL and the key | 🟡 Tried with wakatime-cli 1.139 |
| Documentation | Installation, hosting, API, privacy and adding an agent are explained in both languages | 🟢 |
| English and French | The website and the extension exist in both languages | 🟢 |

**To move on:** both maintainers use it for 7 days with no loss.

## v0.2: AI and widgets

This is what sets Tickwise apart, so it comes before teams.

| Feature | Done when | Status |
| --- | --- | --- |
| AI agent sessions | A Claude Code session shows its duration, model, tokens and project | 🟡 Tried with real Claude Code and a fake model |
| Estimated AI costs | Cost reads by model, project and day, with the price used | 🟡 |
| AI or human code | Lines are attributed, or marked "unknown" | 🟡 |
| VS Code widgets | Six widgets can be reordered and hidden | 🟡 |
| Unlimited goals | A time target per project or language, per day or week | 🟡 |
| WakaTime import | A WakaTime export is imported with no duplicates | 🟡 |
| JSON and CSV export | You get all your data back | 🟡 |
| WakaTime clients: statistics | Existing clients read summaries, statistics and projects | 🟡 |

**To move on:** 10 outside testers, and AI costs verified.

### AI agents

Claude Code comes first, then one adapter per tool, depending on what each one exposes. Prompts, answers and code are never collected. What each agent sends is described in [docs/agent-exports.md](docs/agent-exports.md).

| Agent | Status |
| --- | --- |
| Claude Code | 🟡 Can be linked from VS Code and JetBrains, which add the project |
| Codex | 🟡 Can be linked from VS Code and JetBrains; gives neither session nor project |
| Copilot | 🟡 Copilot CLI can be started and measured from VS Code and JetBrains; gives no project |
| Cursor | ⚪ No OpenTelemetry export found; needs its own program |

## v0.3: sharing and integrations

All sharing is a choice, and private by default.

| Feature | Done when | Status |
| --- | --- | --- |
| Natural-language assistant | Every answer shows the figures and period used | 🟡 |
| Daily summary | A standup draft is made from projects, branches and commits | 🟡 |
| Own key or local model | You use your provider's key, stored encrypted, or a compatible local model | 🟡 |
| MCP server | An agent reads the statistics with a read-only key | 🟡 |
| GitHub and GitLab | Every commit and PR shows its coding time | 🟡 |
| Email reports | You choose how often, and unsubscribe in one click | 🟡 |
| Public profile, badges, charts | Each public item is turned on separately | 🟡 |
| Public and private leaderboards | Taking part is a choice | 🟡 |
| Custom rules | A preview shows the effect before history changes | 🟡 |
| Calendar and external durations | Meetings don't inflate coding time | 🟡 |

**To move on:** 3 outside pull requests merged.

## v1.0: teams and freelancers

Each member sees and accepts what they share. There is no individual score.

| Feature | Done when | Status |
| --- | --- | --- |
| Teams and roles | Owner, admin, member and viewer have tested permissions | 🟡 |
| Team dashboards | Each member sees and accepts what they share | 🟡 |
| Team AI budget | An alert is sent at 80% and 100% of the budget | 🟡 |
| Invoices | A PDF invoice comes from a project, a period and a rate | 🟡 |
| Slack and webhooks | A signed event is sent to a chosen URL | 🟡 |
| OAuth 2.0 apps | A third-party app gets limited access that can be revoked | 🟡 |

**To move on:** security audit, and a stable API.

## After v1.0

Some of these started early.

| Feature | Status |
| --- | --- |
| Browser extension | 🟡 Tried in Chromium, not in Firefox yet |
| JetBrains plugin | 🟡 Tried on Linux, not on Windows or macOS yet |
| Neovim plugin (not in the original specification) | 🟡 Tried on Linux, not on Windows or macOS yet |
| Desktop app | ⚪ The website can already be installed as an app |
| Mobile app | ⚪ The website can already be installed as an app |
| SSO with OIDC, and SCIM | ⚪ |

## Not planned

Screenshots, keystroke recording, and any individual score used to rate an employee.

## Want to help?

Start with [CONTRIBUTING.md](CONTRIBUTING.md) and the [good first issues](https://github.com/prince0xdev/tickwise/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22).
