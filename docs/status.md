# Project status

English | [Français](status.fr.md)

Updated on 30 December 2026.

## Done

- **`apps/api`**: Laravel project with the tables, the models and the 174 routes of the contract. Tried on SQLite, MySQL 8.4 and PostgreSQL 19. The 46 routes of v0.1 are written, and the others answer 501. Each route checks the session or the permission the contract asks. `pnpm check:server` passes its 48 checks on the three databases. The figures of agents and the goals stay empty until v0.2. `heartbeats` isn't partitioned by month yet: to settle with the load test.
- **`packages/core`**: time calculation, masking, API client, sample data. Tested.
- **API contract**: `openapi.yaml`, 174 routes. The 46 of v0.1 are written on the server side.
- **`apps/web`**: every screen of `interface.md`, from v0.1 to v1.0, plus the 3D home page. Checked in Chromium on desktop, tablet and phone, in demo mode and against the test server. `pnpm test:e2e` replays signing in, the dashboard, a project, the agents, creating a goal and preparing an invoice, on desktop and phone.
- **Simulated account** (`packages/core/src/account.ts`): it answers the same routes for the site's demo and for the test server.
- **Documentation** at `/docs`: Markdown pages in `apps/web/content/docs`, a search, the routes of the contract (`pnpm docs:api`), and the roadmap and changelog read from their own files. Each instance shows the one of its version.
- **`tools/mock-api.mjs`**: a test server that follows the contract, with simulated failures. `pnpm dev:api` starts it.
- **`pnpm check:server`** (`tools/check-server.mjs`): 48 checks that say if a server follows the contract for v0.1. The test server passes all of them but one: it has a single set of data for everyone.
- **`apps/vscode`**: complete extension. Collection, durable queue, uploads, masking, sign-in by code or by key, status bar, six widgets, full tab, linking Claude Code and Codex, starting Copilot CLI with its measurements.
- **`apps/browser`**: browser extension. Sites chosen one by one, GitHub and GitLab projects, queue kept while offline, masking, sign-in by code, popup and settings in HeroUI. Tried in Chromium against the test server. Not yet tried in Firefox, nor with the browser's real permission prompt.
- **`apps/jetbrains`**: plugin for JetBrains IDEs (2024.3 and later). Same rules, same masking, same widgets and same agents as the VS Code extension, rewritten in Kotlin. The widget page is the one from `apps/vscode`. Tried in IntelliJ IDEA 2024.3 on Linux against the test server: sign-in by key, demo, typing, uploads, widgets, full view, log and diagnostics. Not yet tried on Windows or macOS, nor published on the JetBrains Marketplace.
- **`apps/neovim`**: plugin for Neovim 0.9 and later, with Node.js 20 or newer. Activity, lines, durable queue, masking, sign-in by code or by key, a window for the day, a log of uploads and time for the status line. Tried on Linux with Neovim 0.9.5 and 0.11.5 against the test server. Not yet tried on Windows or macOS. It doesn't link agents and doesn't measure builds.
- **Docker**: `compose.yaml` starts the site, the API, its worker, its scheduler, Postgres and Redis, and keeps the data. `compose.demo.yaml` starts the site and the test server. The site's image also works alone, with `TICKWISE_API_URL`. `heroku.yml` starts the API and its worker on Heroku: not tried there yet. CI starts both, checks the API against the contract, and restarts it to see that nothing is lost.
- **Installable app**: manifest, icons and an offline page (`public/sw.js`) that keeps no account data. Settings, Apps section. Not yet tried on a real phone; outside `localhost`, it needs https.
- **English and French**: site, extensions, invoices, reports and test server. English is written in the code and French is its translation. The terminal tools and the addresses of the site are in English only. The site follows the browser, then the person's choice (`tickwise_language` cookie and the account's `locale` setting). The extension follows the language of VS Code.
- **Open source repository**: AGPL-3.0 and MIT licenses, guides in English and French, issue and pull request templates, automatic checks.
- **Versions**: `pnpm release` opens the GitHub page of a new version, filled in. Once a person publishes it, `release.yml` builds the four extensions from it and adds them. This workflow has not run on GitHub yet.
- **`demo` branch**: `main` plus the `data/` folder, sample data you can edit. See `donnees-de-base.md` (French).
- **Mobile and extension design**: the day reads on a crown, with more space between blocks.

The extension was installed from its package in code-server 4.151 (VS Code 1.151) and tested against the test server. It installs in desktop VS Code on Windows, but its features haven't been checked there. It has **not** been tried on macOS. Claude Code 2.1.358 was really linked and measured from VS Code and IntelliJ IDEA, with a fake model and no account.

## Try it

```bash
pnpm install
pnpm dev                 # the site with sample data
pnpm demo                # the site connected to the test server
docker compose -f compose.demo.yaml up --build # the same thing in Docker
docker compose up --build # the site and the real API
pnpm load:server         # the load test of a server
pnpm demo:vscode         # builds and installs the extension
pnpm demo:browser        # builds the browser extension
pnpm demo:jetbrains      # builds the JetBrains plugin (Java 21)
pnpm demo:neovim         # builds the Neovim plugin
pnpm dev:api             # the test server alone, port 8000
pnpm release             # shows the link that publishes a new version
pnpm package:vscode      # creates apps/vscode/dist/tickwise.vsix
```

To connect the site to the test server: `TICKWISE_API_URL=http://127.0.0.1:8000 pnpm dev`, or `$env:TICKWISE_API_URL='http://127.0.0.1:8000'; pnpm dev` in PowerShell. The account and the key are shown when `pnpm dev:api` starts.

## To do next, in order

Every feature, version by version: `ROADMAP.md`. Change its status when a feature moves forward.

1. Try the site, the extensions, wakatime-cli, a GitHub app and real emails with the real server.
2. Link Claude Code with a real account, and compare its cost with the bill.
3. Try the extension in desktop VS Code and the JetBrains plugin on Windows and macOS.
4. Connect the screens to real services: emails, GitHub, GitLab, Slack, calendars, the assistant's model and MCP. They have only been tried with the test server.
5. Turn on private vulnerability reporting and the protection of `main` on GitHub.

## Good to know

- Licenses: AGPL-3.0 for the site, the API and the rest of the repository; MIT for `apps/vscode`, `apps/browser`, `apps/jetbrains`, `apps/neovim` and `packages/*`.
- The time calculation, the masking and the sorting of lines exist twice: in TypeScript (`packages/core`, `apps/vscode`) and in Kotlin (`apps/jetbrains`, `core` folder). A rule that changes must change on both sides, with its test. Neovim uses the TypeScript files of `apps/vscode/src` directly: they must not import `vscode`.
- The extension waits for the account's masking settings before any upload. A pasted key therefore needs the `account:read` scope.
- Build and test tasks (`apps/vscode/src/tasks.ts` and `Tasks.kt`): 15 minutes at most, with the window in front. Typing comes first. VS Code recognizes them by their group, JetBrains by its own announcements.
- It never credits a line to AI. A paste, a rewrite by an agent or a reformat counts as "unknown".
- Codex: only link `metrics_exporter`. Its logs (`exporter`) contain the commands, their output and the account's email, even with `log_user_prompt = false`. Checked with Codex 0.180 and a fake model, on the command line and in the mode its VS Code extension starts. Not yet tried with a real account.
- Other agents: `docs/agent-exports.md` says what each one sends. Copilot CLI has no settings file: the VS Code extension starts it in its own terminal (`apps/vscode/src/copilot.ts`), with its metrics only. Tried on Linux with version 1.0.129 and a fake model; not yet on Windows or macOS, nor with a real account. The JetBrains plugin does the same in its Run window (`Copilot.kt`): the two follow the same rules. Gemini CLI must not be linked: it puts the account's email on each metric.
- Linking an agent writes the Tickwise key in plain text in that agent's settings file, readable only by the user. The extension says so first.

## To settle with the server developer

- Start with `pnpm check:server http://localhost:8000`: it says what is done, what to fix and what isn't written yet. The time may be computed in a queue: the check waits up to 10 seconds.
- Agents: `docs/agent-exports.md` says what each one sends and how to count it, with real exports in `packages/core/test/fixtures`. `AiSession` has a new field, `agent_seconds`: a session can stay open for hours and work for minutes.
- Dates are in UTC, even for the points of a timeline by day: midnight in Paris is `23:00:00Z` the day before. The clients find the day again with the person's time zone.
- WakaTime tools: `readWakatimeHeartbeat` (`packages/core/src/wakatime.ts`) and `tools/mock-wakatime.mjs` show the exchange, checked with wakatime-cli 1.139. Three things changed in the contract: it calls `/statusbar/today` and not only `/status_bar/today`; `heartbeats.bulk` answers with pairs `[answer, status]`; it refuses any key that isn't a UUID, so `POST /api-keys` takes `format: wakatime`. Never keep the `dependencies` it can send, nor the full address of a page.
- PDF invoices: Latin, Greek and Cyrillic names must display and copy correctly. The site announces the other characters from `unprintable` (`packages/core/src/pdf-font.ts`): keep the same list. The Arimo fonts (OFL license) are in `packages/core/fonts`.
- Codex: `readCodexUsage` (`packages/core/src/codex.ts`) shows how to read its metrics, with a real export in `packages/core/test/fixtures`. It sends each metric twice (`codex.turn.token_usage` and its `v2` version): read only one. It gives neither session nor project. The cost still has to be worked out from the dated prices.
- Copilot CLI: `readCopilotTotals` and `copilotSince` (`packages/core/src/copilot.ts`) show how to read its metrics, with a real export in the fixtures. Each export repeats the totals of the process (`service.instance.id`): keep the last ones and only count the difference. It gives neither project nor cost.
- OpenTelemetry: the agents send to `/api/v1/otlp/v1/…`, as in the contract. On `/logs`, never keep the text of a prompt, a command or an output, even if a client sends some.
- The browser extension sends `type: domain` heartbeats, with no language or branch. Don't show them as an unknown language. The approval page receives `for=browser` or `for=neovim`.
- Links sent by email: `/password?token=`, `/verify-email?token=` and `/unsubscribe?token=`. The address to approve a device is `/device`.
- Language: the site and the extension send `Accept-Language` (`fr` or `en`). The server's error messages, invoices and emails must follow it. For an email, use the account's `locale` setting.
- Masked names (`masqué.ts`, `Projet masqué`) stay in French in both languages: they go to the server and must stay identical.
- Signing in with GitHub: the site calls `/auth/github/redirect` and `/auth/github/callback` itself, and the second one now answers with the session, not with a redirect. The callback address to give to GitHub is the site's, `/api/session/github/callback`. `state` works once, for 10 minutes. Only join an existing account when the email address is verified on both sides. `github_sign_in` in `/meta` shows or hides the button. Only tried with the test server, which plays GitHub's part.
- OAuth apps: `/oauth/authorize` redirects to the site, `/authorize?request={id}`. The person answers there, through the two new routes `/oauth/requests/{request_id}`. An unknown app or address gets a 422, never a redirect. The test server shows the whole exchange, with PKCE, codes that work once and refresh tokens. It doesn't check the scopes: the real server must.
- The assistant and the day's summary need a website session: the extension therefore opens the site.

## Open decisions

- Final name, publisher name on the Marketplace, public instance or not, hosting for the site (Heroku or Vercel).
- Heroku has been in maintenance, with no new features, since February 2026. Keep standard Docker images.
- Logo: the `docs/brand/*.svg` files are the reference. The images in `docs/brand/images` show a variant whose blue block is too wide.
