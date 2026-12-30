# Roadmap

English | [Français](ROADMAP.fr.md)

What is done, what is next and in which order, for people and for coding agents. Last updated: 30 December 2026.

We move to the next version when its exit criterion is met, not on a date. A feature is delivered when its "Done when" is verified with the real server. The full specification is in [docs/specification.md](docs/specification.md) and the detailed progress in [docs/status.md](docs/status.md).

## Where we are

**Works today, with sample data or the test server**

- The website: every screen planned up to v1.0.
- The extensions for VS Code, JetBrains IDEs, Neovim and browsers.
- Linking Claude Code, Codex and Copilot CLI.
- Sending from the plugins made for WakaTime, in other editors.
- The documentation, in English and French.

**Next: the Laravel API v0.1**

- It is 46 of the 174 routes of the [contract](packages/contract/openapi.yaml). They are written in `apps/api`. The other routes are defined and answer 501.
- It unblocks everything else. Its batches are listed below, in order.

**What you can't do yet**

- Track your own time: nothing stores real data before the API.
- Install an extension from a store: you download its file from the [versions page](https://github.com/prince0xdev/tickwise/releases).
- Host a complete Tickwise.

## Start here if you write code

1. Read [CLAUDE.md](CLAUDE.md): the rules and the commands. They apply to every tool and every person.
2. Pick one line of this page. Each one has a stable code, such as `API-5` or `A2`: use it in the issue and in the pull request.
3. Check that the batches it depends on are finished, and that no open issue or pull request already covers it.
4. Read the "Done when" of the line, then its routes in the contract. Search in that file, don't read it whole.
5. Write the test first, then the code. Stay within the line you picked.
6. When it is finished, change its status here and in the French version, update the project status, and add a line to the changelog.

When two sources disagree, the first one in this list wins:

1. The [contract](packages/contract/openapi.yaml), for routes, fields and errors.
2. [CLAUDE.md](CLAUDE.md), for the rules of the project.
3. This page, for the order of the work.
4. The [specification](docs/specification.md), for the intention. Its folder layout is older than the code: don't create `packages/ui`, `packages/api-client`, `packages/config` or `infra` because of it.

### Where things are

| Part | Folder | What to know |
| --- | --- | --- |
| Contract | `packages/contract` | Change a route here first, then run `pnpm docs:api` |
| Shared rules | `packages/core` | Time, masking, formats, API client, reading of each agent's data |
| API | `apps/api` | Laravel. Holds the business rules and authentication |
| Website | `apps/web` | Next.js. Reaches the API only through `/api/proxy` |
| VS Code | `apps/vscode` | Its widget page and rules are reused by other extensions |
| JetBrains | `apps/jetbrains` | Kotlin copy of the shared rules: change both together |
| Neovim | `apps/neovim` | Lua, with the TypeScript rules of VS Code |
| Browsers | `apps/browser` | Sites are allowed one by one |
| Test server | `tools/mock-api.mjs` | Shows the expected behaviour of every route |
| Server check | `tools/check-server.mjs` | Says what a real server is still missing for v0.1 |

## How to read the statuses

A feature that needs the API never counts as done before the real server exists, even if its screen is ready.

| Status | Meaning |
| --- | --- |
| 🟢 Done | Works without the API |
| 🟡 Built, waiting for the API | The client side is built and runs on sample data or the test server |
| 🟠 Partial | Some of the client side is missing too, as noted |
| ⚪ To do | Not started |

For a 🟡 line, the work left is on the server: don't build the screen again.

## The next step: the API v0.1, batch by batch

One batch is one pull request, or a few small ones. Take them in order, unless the "Needs" column allows otherwise. The tables, models and routes of every version exist already in `apps/api`. A batch replaces the 501 answers of its routes. **`API-1` to `API-9` are written; `API-10` is left.**

| Batch | Content | Routes | Needs |
| --- | --- | --- | --- |
| `API-1` Base | Postgres, Redis queue, errors in the contract's format, automatic checks, `/health`, `/meta`, `/languages` | 3 | Nothing |
| `API-2` Accounts | Sign up, sign in, sign out, forgotten password, email check | 6 | `API-1` |
| `API-3` Settings | Profile, time zone, idle delay, masking choices, deleting the account | 7 | `API-2` |
| `API-4` Keys | Hashed API keys, permissions, revoking | 3 | `API-2` |
| `API-5` Heartbeats | One or a batch, duplicates, reading and deleting a period | 4 | `API-3`, `API-4` |
| `API-6` Time | Calculation in a queue, today, summary, timeline, breakdown, durations | 5 | `API-5` |
| `API-7` Projects and machines | Projects, branches, files, merging, machines | 9 | `API-6` |
| `API-8` Sign-in from elsewhere | Approving an editor by code, signing in with GitHub | 5 | `API-4` |
| `API-9` WakaTime clients | Sending, and today's total at both addresses | 4 | `API-6` |
| `API-10` Hosting | The API's image in `compose.yaml` with Postgres and Redis, load test | 0 | All the others |

### How to check a batch

Start the API, then run this command from the root. It says, route by route, what follows the contract, what to fix and what isn't written yet.

```bash
pnpm check:server http://localhost:8000
```

A few checks also call a route of a later batch. They stay "not written yet" until then: that is normal, but nothing may be "to fix".

| Batch | Groups of the check to look at |
| --- | --- |
| `API-1` | The server |
| `API-2` | Accounts, except GitHub |
| `API-3` | Settings, and the end of Leaving |
| `API-4` | Keys and devices, except the editor's code |
| `API-5` | Receiving time, and the start of Leaving |
| `API-6` | Counting time |
| `API-7` | Projects and machines, Everyone at home |
| `API-8` | The rest of Accounts, and of Keys and devices |
| `API-9` | Tools made for WakaTime |
| `API-10` | All of them, on the instance started by Docker |

Each batch also has its own Pest tests in `apps/api/tests`.

### What to watch out for

- **Time**: a gap equal to the idle delay counts, a longer one opens a new duration. With 2 minutes of code, 13 of pause and 1 of code, a delay of 15 gives 16 minutes and a delay of 10 gives 3. Follow `packages/core/src/duration.ts`.
- **Days**: dates travel in UTC, but a day starts at midnight in the person's time zone.
- **Duplicates**: a heartbeat carries a UUID made by the client. Sent twice, it counts once.
- **Recalculation**: the heartbeat is the raw data. Changing the idle delay changes the past totals.
- **Privacy**: refuse any field that could hold code, a prompt or an answer.
- **Isolation**: someone else's project answers 404, as if it didn't exist.
- **Database**: standard Postgres only. Authentication stays in Laravel, and Supabase's automatic data API stays off.
- **WakaTime**: follow `packages/core/src/wakatime.ts` and `tools/mock-wakatime.mjs`, checked with the real client.

The questions already answered for the server are in [docs/status.md](docs/status.md), under "To settle with the server developer".

## v0.1: the foundation

| Feature | Done when | Server side | Status |
| --- | --- | --- | --- |
| `F1` Account and API key | You sign in by email or GitHub, then create and revoke a key | `API-2`, `API-4`, `API-8` | 🟡 Server written, to try with a real GitHub app and real emails |
| `F2` VS Code extension | Time shows up after pasting the key, with no other setting | `API-3` to `API-6` | 🟡 Server written, to try with the extension |
| `F3` Receiving heartbeats | Single and batch sending work; a duplicate counts once | `API-5` | 🟢 |
| `F4` Offline mode | A day without network syncs with no loss | `API-5` | 🟡 Server written, to try with the extension |
| `F5` Dashboard | Today, 7 days, 30 days or free dates; full history | `API-6` | 🟡 Server written, to try with every screen |
| `F6` Breakdowns | Projects, languages, editors, machines, branches, files, categories | `API-6` | 🟡 Server written, to try with every screen |
| `F7` Project page | Time, and the most worked-on branches and files | `API-7` | 🟡 Server written, to try with every screen |
| `F8` Privacy | File, folder, branch and project names can be masked before sending | `API-3` | 🟡 Server written, to try with the extension |
| `F9` Self-hosting | `docker compose up` gives a usable instance | `API-10` | 🟠 Starts the website and the test server, which keeps no data |
| `F10` WakaTime clients: sending | Existing clients send their time and read today's total after changing the API URL and the key | `API-9` | 🟡 Tried with wakatime-cli 1.139 on the test server. Real server written, to try with it |
| `F11` Documentation | Installation, hosting, API, privacy and adding an agent are explained in both languages | None | 🟢 |
| `F12` English and French | The website and the extension exist in both languages | None | 🟢 |

**To move on:** both maintainers use it for 7 days with no loss.

## v0.2: AI and widgets

This is what sets Tickwise apart, so it comes before teams. On the server: 26 routes, after v0.1.

| Feature | Done when | Tag in the contract | Status |
| --- | --- | --- | --- |
| `A1` AI agent sessions | A Claude Code session shows its duration, model, tokens and project | AI | 🟡 Tried with real Claude Code and a fake model |
| `A2` Estimated AI costs | Cost reads by model, project and day, with the price used | AI | 🟡 |
| `A3` AI or human code | Lines are attributed, or marked "unknown" | AI | 🟡 |
| `A4` VS Code widgets | Six widgets can be reordered and hidden | Statistics, AI, Goals | 🟡 |
| `A5` Unlimited goals | A time target per project or language, per day or week | Goals | 🟡 |
| `A6` WakaTime import | A WakaTime export is imported with no duplicates | Imports and exports | 🟡 |
| `A7` JSON and CSV export | You get all your data back | Imports and exports | 🟡 |
| `A8` WakaTime clients: statistics | Existing clients read summaries, statistics and projects | WakaTime compatibility | 🟡 |

**To move on:** 10 outside testers, and AI costs verified.

### What to watch out for with AI

- **Two times, never added together**: three agents working for one hour make three agent hours, but one hour on the calendar.
- **Dated prices**: a price that changes never changes a past cost. A cost is always shown as an estimate.
- **Doubt stays doubt**: a line whose author isn't certain is "unknown".
- **Never collected**: prompts, answers and code, even if an agent sends them.

### AI agents

Claude Code comes first, then one adapter per tool, depending on what each one exposes. What each agent sends is described in [docs/agent-exports.md](docs/agent-exports.md), with real exports in `packages/core/test/fixtures`.

| Agent | Status |
| --- | --- |
| Claude Code | 🟡 Can be linked from VS Code and JetBrains, which add the project |
| Codex | 🟡 Can be linked from VS Code and JetBrains; gives neither session nor project |
| Copilot | 🟡 Copilot CLI can be started and measured from VS Code and JetBrains; gives no project |
| Cursor | ⚪ No OpenTelemetry export found; needs its own program |

## v0.3: sharing and integrations

All sharing is a choice, and private by default. On the server: 52 routes, once the v0.2 criterion is met.

| Feature | Done when | Tag in the contract | Status |
| --- | --- | --- | --- |
| `S1` Natural-language assistant | Every answer shows the figures and period used | Assistant | 🟡 |
| `S2` Daily summary | A standup draft is made from projects, branches and commits | Assistant | 🟡 |
| `S3` Own key or local model | You use your provider's key, stored encrypted, or a compatible local model | Assistant | 🟡 |
| `S4` MCP server | An agent reads the statistics with a read-only key | MCP | 🟡 |
| `S5` GitHub and GitLab | Every commit and PR shows its coding time | Integrations | 🟡 |
| `S6` Email reports | You choose how often, and unsubscribe in one click | Reports | 🟡 |
| `S7` Public profile, badges, charts | Each public item is turned on separately | Public sharing | 🟡 |
| `S8` Public and private leaderboards | Taking part is a choice | Leaderboards | 🟡 |
| `S9` Custom rules | A preview shows the effect before history changes | Rules and external durations | 🟡 |
| `S10` Calendar and external durations | Meetings don't inflate coding time | Integrations, Rules and external durations | 🟡 |

The assistant calls predefined functions and never writes SQL. The MCP server offers `get_today`, `get_summary`, `list_projects`, `get_ai_costs` and `get_goals`, all read-only. Tickwise stays fully usable without a model key.

**To move on:** 3 outside pull requests merged.

## v1.0: teams and freelancers

Each member sees and accepts what they share. There is no individual score. On the server: 50 routes, once the v0.3 criterion is met.

| Feature | Done when | Tag in the contract | Status |
| --- | --- | --- | --- |
| `T1` Teams and roles | Owner, admin, member and viewer have tested permissions | Teams | 🟡 |
| `T2` Team dashboards | Each member sees and accepts what they share | Teams | 🟡 |
| `T3` Team AI budget | An alert is sent at 80% and 100% of the budget | Teams | 🟡 |
| `T4` Invoices | A PDF invoice comes from a project, a period and a rate | Invoices | 🟡 |
| `T5` Slack and webhooks | A signed event is sent to a chosen URL | Integrations, Webhooks | 🟡 |
| `T6` OAuth 2.0 apps | A third-party app gets limited access that can be revoked | OAuth 2.0 | 🟡 |

**To move on:** security audit, and a stable API.

## After v1.0

Some of these started early.

| Feature | Status |
| --- | --- |
| `L1` Browser extension | 🟡 Tried in Chromium, not in Firefox yet |
| `L2` JetBrains plugin | 🟡 Tried on Linux, not on Windows or macOS yet |
| `L3` Neovim plugin (not in the original specification) | 🟡 Tried on Linux, not on Windows or macOS yet |
| `L4` Desktop app | ⚪ The website can already be installed as an app |
| `L5` Mobile app | ⚪ The website can already be installed as an app |
| `L6` SSO with OIDC, and SCIM | ⚪ |

## Work that doesn't need the API

- Try the VS Code extension on macOS, and all its features in desktop VS Code on Windows.
- Try the JetBrains and Neovim plugins on Windows and macOS, and the browser extension in Firefox.
- Publish the VS Code extension on the Marketplace and on Open VSX. The publisher's name must be chosen first.
- Link Claude Code with a real account, and compare the estimated cost with the bill.

## Quality targets

These are starting assumptions, to be confirmed by the load test of `API-10`.

| Subject | Target |
| --- | --- |
| Receiving a batch of 25 heartbeats | 95% of answers under 200 ms |
| Dashboard over 30 days | 95% of answers under 500 ms, on the API side |
| Freshness of the widgets | Under 60 seconds |
| Starting the VS Code extension | Under 100 ms |
| Calculating time and costs | 95% covered by tests |
| Sign-up, key, first time shown | End-to-end tests |
| Website | WCAG 2.1 AA, keyboard, readable at 360 px wide |
| Deleted account | Erased at once, and from backups within 30 days |

## Still to decide

Only the maintainers decide these. An agent asks, and doesn't choose for them.

- The final name: an iPhone time-tracking app is already called Tickwise.
- The publisher's name on the extension stores.
- A public instance, or only self-hosting.
- Where the website is hosted: Heroku or Vercel. Everything must keep running in standard Docker images.

## Not planned

Screenshots, keystroke recording, and any individual score used to rate an employee.

## Want to help?

Start with [CONTRIBUTING.md](CONTRIBUTING.md) and the [good first issues](https://github.com/prince0xdev/tickwise/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22).
