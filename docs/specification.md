# Specification: an open source alternative to WakaTime

English | [Français](specification.fr.md)

29 December 2026

## Vision and scope

We are building an open source, self-hostable code tracker that measures the work of people and of AI agents. The features WakaTime keeps for its paid plans are included. The interface, the name and the brand are original.

**Who it is for**

- **Solo developer**: see your time, projects and AI costs without entering anything.
- **Freelancer**: turn that time into an invoice.
- **Team**: follow activity and the AI budget on your own server.
- **Open source contributor**: run the project locally and deliver a first PR easily.

**What must set us apart**

1. AI is at the centre: agent sessions, tokens, costs, a natural-language assistant and an MCP server.
2. The widgets live in VS Code, not only on the web.
3. The history is complete and the export is free, with no paid tier.
4. Existing WakaTime clients work by changing the API URL.

**Out of scope for v1**: mobile app, plugins for every editor, screenshots, keystroke recording, and any individual score used to rate an employee.

## Name and identity

The working name is **Tickwise**. It isn't final: an [iPhone time-tracking app](https://apps.apple.com/bs/app/tickwise/id6593669434) already uses it.

| Element | Choice |
| --- | --- |
| Idea | "Every tick counts." One mark per moment of work |
| Symbol | Five marks on a baseline; the last one is a blue cursor |
| Human colour | Orange `#FF5A1F` |
| AI colour | Glacier `#8FE3FF`, in the logo and in the charts |
| Backgrounds and text | Ink `#0E0F0C`, bone `#F4F1E8`, grey `#8B8D83` |
| Typefaces | Schibsted Grotesk for headings, Commit Mono for figures |
| Mood | Industrial measuring instrument, Swiss grid, flash photography |
| Avoid | Purple gradient, neon, robot, brain, clock face, check mark |

## What WakaTime does, free and paid

The free plan stops at one week of history. AI, export from the dashboard, invoices and advanced commit statistics start at $14 a month ([pricing](https://wakatime.com/pricing)).

| Area | Free | Paid | Lowest plan |
| --- | --- | --- | --- |
| History | 1 week | 2 weeks, then complete | Basic $9, Premium $14 |
| Reports | Weekly | Daily and weekly | Basic |
| Goals | 1 | 3, then unlimited | Basic, Premium |
| Leaderboards | Public | Private: 5, 50, 100 or 1,000 developers | Basic to Business |
| AI | Not mentioned | Adoption, models, spending, AI or human code | Premium |
| Commits and PRs | Not mentioned | Advanced statistics | Premium |
| Billing | Not mentioned | Invoices made from coding time | Premium |
| Team | Not mentioned | Dashboards, reports, access rights | Team $21 per developer |
| Enterprise | Not mentioned | SSO, OIDC, SCIM, support | Business $24 per developer |

The rest of the product, to cover as well:

- **Collection**: [more than 100 editors, IDEs and terminals](https://wakatime.com/), a desktop app, a browser extension and 15 AI assistants.
- **Team and AI**: spending per developer, and how much generated code people rewrite ([teams page](https://wakatime.com/teams)).
- **Integrations**: GitHub, GitLab, Bitbucket, Slack, Office 365, Google and Microsoft Calendar, Zoom, Paymo, Zube ([list](https://wakatime.com/integrations)).
- **Data**: custom rules, external durations, exports, insights and OAuth 2.0 ([API](https://wakatime.com/developers)).
- **Privacy**: masking of files, folders, branches and projects; offline mode ([FAQ](https://wakatime.com/faq)).

## Existing open source alternatives

Basic tracking already exists in open source. Among the three projects studied, none puts forward detailed tracking of AI tokens and costs: that is our opening.

| Project | Strengths | What is missing |
| --- | --- | --- |
| [Wakapi](https://github.com/muety/wakapi) | MIT license, Go, about 4,500 stars, compatible with WakaTime clients, import | Goals, teams, a rich API; no AI feature described; outside PRs suspended |
| [Hackatime](https://hackatime.hackclub.com/wakatime-alternative) | Free, unlimited history, more than 70 editors, AI and human time | Teams and tokens, with no plan to add them |
| [Ziit](https://github.com/0pandadev/ziit) | VS Code extension, WakaTime and Wakapi import, badges, leaderboard | No AI feature mentioned |

## Features to build

The MVP (v0.1) comes down to nine features. AI arrives as early as v0.2, before teams, because it is what sets us apart.

### v0.1: the foundation

| Feature | Done when |
| --- | --- |
| Account and API key | You sign in by email or GitHub, then create and revoke a key |
| VS Code extension | Time shows up after pasting the key, with no other setting |
| Receiving heartbeats | Single and batch sending work; a duplicate counts only once |
| Offline mode | A day without network syncs with no loss |
| Dashboard | Today, 7 days, 30 days or free dates; full history |
| Breakdowns | Projects, languages, editors, machines, branches, files, categories |
| Project page | Time, and the most worked-on branches and files |
| Privacy | File, folder, branch and project names can be masked before sending |
| Self-hosting | `docker compose up` gives a usable instance |

### v0.2: AI and widgets

| Feature | Paid at WakaTime | Done when |
| --- | --- | --- |
| AI agent sessions | Yes | A Claude Code session shows its duration, model, tokens and project |
| Estimated AI costs | Yes | Cost reads by model, project and day, with the price used |
| AI or human code | Yes | Lines are attributed, or marked "unknown" |
| VS Code widgets | Not listed | Six widgets can be reordered and hidden |
| Unlimited goals | Yes | A time target per project or language, per day or week |
| WakaTime import | Not applicable | A WakaTime export is imported with no duplicates |
| JSON and CSV export | Yes, from the dashboard | You get all your data back |

### v0.3: sharing and integrations

| Feature | Paid at WakaTime | Done when |
| --- | --- | --- |
| Natural-language assistant | Not listed | Every answer shows the figures and period used |
| MCP server | Not listed | An agent reads the statistics with a read-only key |
| GitHub and GitLab | Yes, advanced | Every commit and PR shows its coding time |
| Email reports | Daily: yes | You choose how often, and unsubscribe in one click |
| Public profile, badges, embeddable charts | No | Everything is private by default, each item is turned on separately |
| Public and private leaderboards | Private: yes | Taking part is a choice |
| Custom rules | Not listed | A preview shows the effect before history changes |
| External durations and calendar | Not listed | Meetings appear without inflating coding time |

### v1.0: teams and freelancers

| Feature | Paid at WakaTime | Done when |
| --- | --- | --- |
| Teams and roles | Yes | Owner, admin, member and viewer have tested permissions |
| Team dashboards | Yes | Each member sees and accepts what they share |
| Team AI budget | Yes | An alert is sent at 80% and 100% of the budget |
| Invoices | Yes | A PDF invoice comes from a project, a period and a rate |
| Slack and webhooks | Yes | A signed event is sent to a chosen URL |
| OAuth 2.0 apps | Not listed | A third-party app gets limited access that can be revoked |

### After v1.0

SSO with OIDC, and SCIM, browser extension, desktop app, native JetBrains plugin, mobile app.

## AI layer

AI plays two roles: it is measured as an activity, and it helps read the data. The product stays fully usable without a model key.

### Measuring the work of agents

- **Claude Code first.** It already exports sessions, tokens and costs [through OpenTelemetry](https://code.claude.com/docs/en/monitoring-usage). Our API will receive this format, without analysing conversations.
- **Codex, Cursor and Copilot next**, one adapter each, depending on the data the tool really exposes.
- **Two separate times.** Three agents running in parallel for one hour make three agent hours, but one hour of calendar time. Human time stays apart.
- **Estimated cost.** Model prices are dated in the database, so that history doesn't change when a price does. The interface states that this isn't a bill.
- **Never collected**: the text of prompts, the answers and the content of the code.

### Asking questions about your data

- **Assistant**: "What did I spend my week on?", "Which project costs the most in AI?". The model calls predefined functions; it never writes SQL.
- **Daily summary**: a standup draft made from projects, branches and commits.
- **Own key**: the user provides their provider's key, encrypted in the database, or connects a compatible local model.
- **MCP server**: `get_today`, `get_summary`, `list_projects`, `get_ai_costs` and `get_goals`, all read-only.

## VS Code extension

The extension must be enough day to day: you only open the website to analyse a long period. It is written in TypeScript, with its own collector.

| Place | Content |
| --- | --- |
| Status bar | Today's time; details per project and AI cost on hover |
| Side panel | Widgets to reorder, hide or collapse |
| Full tab | 7 and 30 days, filters, link to the website |
| Command palette | Sign in, pause, goal, assistant, diagnostics |

**The six widgets of v0.2**

1. **Today**: total time and comparison with the average of the last 7 days.
2. **Current project**: time for the day, for the week and per branch.
3. **AI agents**: active sessions, tokens and today's cost.
4. **Goals**: progress and time left.
5. **Rhythm**: activity per hour, with human and AI told apart.
6. **Languages and files**: the day's breakdown.

**Experience rules**

- Signing in goes through the browser; pasting a key stays possible.
- Colours come from the active VS Code theme, light, dark or high contrast.
- No notification by default. Pausing takes one click.
- An indicator shows the state: up to date, offline or error, with what to do.
- Activation takes less than 100 ms and typing is never blocked.
- The extension is published on the Marketplace and on Open VSX, for editors derived from VS Code.

## Web interface and UX

Each screen first answers a question with a figure or a sentence, then shows the detail. The visual identity is our own and takes no screen from WakaTime.

| Screen | Question it answers |
| --- | --- |
| Home | What did I do today and this week? |
| Projects | Where did my time go? |
| AI | What are my agents doing, and how much do they cost? |
| Goals | Am I on track? |
| Assistant | How can this figure be explained? |
| Team | Where do our projects and our AI budget stand? |
| Settings | What is collected, and who sees it? |

- **Filters in the URL**: a view can be shared or found again by its link.
- **Command palette**: `Ctrl+K` or `Cmd+K` leads to any screen or project.
- **Shared components**: the website and the extension share colours, charts and duration formats.
- **Useful empty states**: a new account sees the next step, never a chart at zero.
- **English and French** from v0.1.
- **Accessibility**: WCAG 2.1 AA, keyboard navigation, chart values readable as text.
- **Mobile**: every page for viewing works at 360 px wide.

## Technical architecture

Laravel holds all the business rules. Next.js and the extension never talk to the database directly.

*Diagram: everything goes through a single Laravel API (Architecture: clients, application, data)*

Heroku or Docker\
Supabase\
VS Code extension · Collection, widgets, offline\
WakaTime clients · Other editors, changed URL\
AI agents · Sending: OpenTelemetry · Reading: MCP\
Next.js website · Dashboards · Profiles and assistant\
Laravel API · Accounts, keys and permissions · Receiving and statistics · MCP server\
Laravel workers · Redis queue · Durations, costs, reports · Imports and exports\
AI model, optional · Own key or local model\
Postgres · All the data\
Storage · Exports and invoices

- **Laravel**: the API answers fast and queues the calculations. Workers handle the aggregates, emails and imports.
- **Next.js**: server rendering for the home page and public profiles, interactive interface for the dashboards.
- **Supabase**: Postgres and file storage. The automatic data API is turned off, because everything goes through Laravel.
- **Database connection**: the [pooler in session mode](https://supabase.com/docs/reference/postgres/connection-strings), port 5432, is meant for a permanent server on an IPv4 network.
- **Authentication in Laravel**, not in Supabase Auth. A self-hosted instance then only needs a standard Postgres.
- **Heroku**: one app for the API and its workers, another for the website. No lasting file is written to their disk.

⚠️ Since February 2026, Heroku has been in [maintenance with no new features](https://heroku.com/blog/an-update-on-heroku). It stays usable, but everything must run in standard Docker images so that the host can be changed.

## Data, API and calculation rules

The heartbeat is the raw data: a file, an instant, a context. Everything else is recalculated from it.

### Main tables

| Group | Tables | Role |
| --- | --- | --- |
| Accounts | `users`, `api_keys`, `machines` | Identity, hashed keys, computers |
| Activity | `heartbeats`, `durations`, `daily_summaries` | Raw data partitioned by month, then aggregates |
| Projects | `projects`, `repositories`, `commits` | Links time to the code |
| AI | `ai_sessions`, `ai_usage_events`, `model_prices` | Sessions, tokens, dated prices |
| Usage | `goals`, `custom_rules`, `external_durations`, `exports` | Goals, corrections, imports and exports |
| Team | `teams`, `team_members`, `sharing_consents` | Roles and accepted sharing |

### Calculating time

1. Sort a user's heartbeats by instant.
2. If the gap between two heartbeats is less than or equal to the idle delay, add it to the time.
3. Otherwise, close the duration and open a new one.
4. Split days according to the user's time zone.

The delay can be set, 15 minutes by default, [as at WakaTime](https://wakatime.com/faq). The extension sends a heartbeat when the file changes, when it is saved, or every 2 minutes of activity.

Example: 2 minutes of code, 13 of pause, then 1 of code give 16 minutes with a delay of 15, but 3 minutes with a delay of 10. This case becomes an automatic test.

### Two APIs

- **`/api/v1`**, our own, described in OpenAPI. The TypeScript client of the website and the extension is generated from it.
- **`/api/wakatime/v1`**, the compatibility layer, limited to what is needed:

| Method | Path | Version |
| --- | --- | --- |
| POST | `/users/current/heartbeats` | v0.1 |
| POST | `/users/current/heartbeats.bulk` | v0.1 |
| GET | `/users/current/statusbar/today`, called by wakatime-cli, and `/users/current/status_bar/today` | v0.1 |
| GET | `/users/current/summaries` | v0.2 |
| GET | `/users/current/stats/:range` | v0.2 |
| GET | `/users/current/projects` | v0.2 |
| GET | `/users/current/all_time_since_today` | v0.2 |

## Monorepo and documentation

A new contributor must be able to run the whole project in under 10 minutes, with sample data. pnpm and Turborepo manage the TypeScript, Composer manages Laravel.

```text
apps/
  api/                Laravel: API, workers, MCP server
  web/                Next.js: website and dashboards
  vscode/             VS Code extension
packages/
  ui/                 Shared components and charts
  api-client/         TypeScript client generated from OpenAPI
  config/             ESLint and TypeScript rules
infra/
  docker/             Images and docker compose
  heroku/             Deployment configuration
docs/adr/             Architecture decisions
```

**At the root from the first public commit**

- [ ] `README.md`: screenshots, installation in three commands, links
- [ ] `CONTRIBUTING.md`: local installation, tests, PR rules
- [ ] `LICENSE`, `CODE_OF_CONDUCT.md`, `SECURITY.md`
- [ ] `AGENTS.md`: conventions and commands for coding agents
- [ ] `.env.example` with comments, without secrets
- [ ] Issue and PR templates, `good first issue` label

The documentation is part of the website, at `/docs`: each instance shows the one of its own version. It covers installation, self-hosting, the API, privacy and creating an AI adapter. A PR that changes a behaviour updates its page.

## Security, privacy and quality

The server never receives code, prompts or keystrokes. Users can see exactly what leaves their machine.

**Security and privacy**

- API keys are hashed, limited to one use and can be revoked. The extension's key only writes heartbeats and only reads the widgets.
- Masking happens on the computer, before sending. A local log shows the latest uploads.
- The export is complete. Deleting the account erases production at once, and backups within 30 days.
- A team only sees the projects the member agreed to share.
- A self-hosted instance sends no usage telemetry without consent.

**Quality targets**

| Subject | Target |
| --- | --- |
| Receiving a batch of 25 heartbeats | p95 under 200 ms |
| Dashboard over 30 days | p95 under 500 ms on the API side |
| Freshness of the widgets | Under 60 seconds |
| Calculating time and costs | 95% test coverage |
| Critical journeys | End-to-end tests: sign-up, key, first time shown |

These targets are starting assumptions, to be confirmed by a load test in v0.1. Each PR goes through Pint, Larastan, Pest, ESLint, TypeScript, Vitest and Playwright.

## Roadmap

We move to the next version when the criterion is met, not on a date. Dates will come once your availability is known.

*Diagram: AI arrives in v0.2, before teams (Roadmap: 4 versions, with a criterion to pass after each one)*

v0.1 Foundation · VS Code extension · API and time calculation · Dashboard · Docker\
v0.2 AI and widgets · AI sessions and costs · Six widgets · Goals · Import and export\
v0.3 Sharing · Assistant and MCP · GitHub and GitLab · Reports, badges · Leaderboards\
v1.0 Teams · Roles and sharing · AI budget · Invoices · Webhooks and OAuth\
We both use it\
7 days with no loss\
10 outside testers,\
AI costs verified\
3 outside PRs\
merged\
Security audit,\
stable API

**Proposed split between two people**

- **Person A**: Laravel API, time calculation, database, deployment.
- **Person B**: VS Code extension, Next.js website, shared components.
- **Together**: OpenAPI contract, written before the code, and cross-review of every PR.

**First batch of work**

- [ ] Create the monorepo, the CI and `docker compose`
- [ ] Write the OpenAPI contract for heartbeats and the day's summary
- [ ] Code the time calculation with its tests
- [ ] Send a first heartbeat from VS Code
- [ ] Show the day's time on the website and in the status bar

## Risks and decisions to make

The main risk is how reliably AI code and human code can be told apart. An extension doesn't always know who wrote a line.

| Risk | Answer |
| --- | --- |
| Uncertain AI attribution | Show "unknown", and only trust tools that declare their changes |
| Volume of heartbeats | Batch sending, monthly partitions, daily aggregates |
| Scope too wide for two people | No v0.3 feature before the v0.2 criterion |
| Heroku in maintenance | Docker images tested in CI |
| Changes to the WakaTime API | Separate compatibility layer, with contract tests |
| Tool seen as surveillance | Sharing accepted by each member, no individual score |
| WakaTime trademark | Distinct name and logo; mention it only to say "compatible" |

**To decide before coding**

- [ ] **Project name**: confirm or replace Tickwise, already used by a time-tracking app, then check trademark, GitHub and Marketplace
- [ ] **License**: AGPL-3.0 for the API and the website, MIT for the extension and the packages, is the proposal. The AGPL requires publishing the changes made to an online service. All MIT would be simpler.
- [ ] **Public instance**: offer one, or only self-hosting. An instance has a cost and obligations about data.
- [ ] **Website hosting**: Heroku like the API, or Vercel
- [ ] **Split** of roles A and B, and time available per week

Any code taken from WakaTime, such as its [VS Code extension](https://github.com/wakatime/vscode-wakatime) under BSD-3-Clause, must keep its license notice. Our extension is written from scratch.

## Sources

Public pages consulted; features only visible after signing in to WakaTime were not tested. "Not listed" means that these pages don't mention the feature or its plan.

- WakaTime: [home](https://wakatime.com/), [pricing](https://wakatime.com/pricing), [teams](https://wakatime.com/teams), [goals](https://wakatime.com/goals), [integrations](https://wakatime.com/integrations), [FAQ](https://wakatime.com/faq), [API](https://wakatime.com/developers)
- WakaTime code: [VS Code extension](https://github.com/wakatime/vscode-wakatime), [wakatime-cli](https://github.com/wakatime/wakatime-cli)
- Alternatives: [Wakapi](https://github.com/muety/wakapi), [Hackatime](https://hackatime.hackclub.com/wakatime-alternative), [Ziit](https://github.com/0pandadev/ziit)
- Technical, read as search excerpts: [Heroku](https://heroku.com/blog/an-update-on-heroku), [Supabase connections](https://supabase.com/docs/reference/postgres/connection-strings), [Claude Code telemetry](https://code.claude.com/docs/en/monitoring-usage)
