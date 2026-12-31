# Changelog

Notable changes, newest first. New lines go under `## Unreleased`, at the top. The website shows this page at `/docs/whats-new`.

## Unreleased

### 31 December 2026

- You can host Tickwise: `docker compose up --build` now starts the website, the real API, its worker, Postgres and Redis, and keeps your data. The demo moves to `docker compose -f compose.demo.yaml up --build`.
- The API can also run on Heroku, with its worker and without Redis. The guide "Host it yourself" gives the commands.
- Searching the documentation now goes straight to the right heading, even far down a long page.
- For the server: an email that fails is sent again, up to five times in about 20 minutes.
- For the server: `pnpm load:server` measures a server under load, against the targets of the roadmap.

### 30 December 2026

- The roadmap now helps you pick your next task: a code for each feature, the server's work cut into ten ordered batches with how to check each one, the quality targets and what is still to decide.
- For the server: the Laravel project starts in `apps/api`, with the database tables, the models and the 174 routes of the contract, up to v1.0. The routes answer 501 until they are written.
- For the server: the 46 routes of v0.1 are written in `apps/api`. Accounts, signing in with GitHub or from an editor, keys, settings, heartbeats, time, projects, machines and the tools made for WakaTime. `pnpm check:server` passes its 48 checks.

## v0.1.0-preview.2

Claude Code is measured from what it really sends, and linking it shares less. The server that keeps real data still isn't written: everything works with sample data.

### 30 December 2026

- Claude Code: its sessions now show their project, their real working time and their lines. The extensions for VS Code and JetBrains find the project from the name of the session's file, without opening it. Tried with Claude Code 2.1.358, a fake model and the test server.
- Privacy: linking Claude Code no longer links its logs, only its numbers, and your Tickwise key no longer goes to other exports you may have. If you linked it with 0.1.0-preview.1, link it again.
- For the server: the contract gains `agent_seconds` on agent sessions, and says how `PUT /ai/sessions` completes a session.
- For the server: `pnpm check:server` tries a Tickwise server and says, route by route, what follows the contract for v0.1. It uses two accounts of its own, then deletes them.
- Fix: with a server that gives its dates in UTC, as the contract asks, the charts by day, by week and by month showed the day before in Europe, Africa and Asia.
- Fix: in English, the calendar of the month showed French initials for the days.
- Test server: a key only opens the routes its permissions allow, and the answers of v0.1 now follow the contract exactly. It also gives the languages, the list of heartbeats and the activity by hour.
- The page of a version on GitHub thanks everyone who took part, with what they did.

## v0.1.0-preview.1

The first version you can download. The server that keeps real data isn't written yet: everything works with sample data.

### 30 December 2026

- The extensions for VS Code, JetBrains IDEs, Neovim, Chrome, Edge, Brave and Opera can be downloaded from the versions page on GitHub, ready to install.
- Tools made for WakaTime can send to Tickwise and read their totals. Settings, "Keys and machines", creates a key they accept and the text to copy into `.wakatime.cfg`, with your masking choices. Tried with wakatime-cli 1.139 and the test server.
- For the server: the contract gains `/api/wakatime/v1/users/current/statusbar/today`, `format` and `wakatime_url` for keys, and the exact answer of `heartbeats.bulk`.
- Fix: the commands of the documentation work when pasted in any terminal. Each request is shown for macOS and Linux, PowerShell or the Command Prompt, starting with yours.
- The roadmap says, for each planned feature, where it is, in English and French. Thanks to @COCOUVI.
- Documentation at `/docs`, in English and French: getting started, privacy, hosting, the API and its routes, adding an agent. It has a search, and shows the roadmap's progress and this changelog from their own files, so they are always the ones of the version you run. With `TICKWISE_LIVE_DOCS=1`, the website reads them live from GitHub instead, with the pull requests open and just merged.
- `pnpm demo` brings the latest version before it starts, on the `main` and `demo` branches, and shows the documentation's address. It never overwrites your files.
- The `demo` branch receives each push to `main` by itself.
- The website can be hosted on Vercel: the settings are in the repository, and the hosting guide explains the rest.
- JetBrains: "Link an agent" also starts GitHub Copilot CLI and measures it, in the Run window. Only its numbers are sent.
- VS Code: measure GitHub Copilot CLI. "Tickwise: Link an agent" starts it in its own terminal and only its numbers are sent: tokens, models, time and lines.
- For contributors: the code now holds the English texts, and French is the translation, in `french.ts` (`French.kt` for JetBrains). A few French labels were unified, such as "Se connecter" for signing in.
- The addresses of the site are in English: `/sign-in`, `/device`, `/app/projects`, `/app/settings/privacy`, `?period=week`. The French ones no longer exist: update your bookmarks and extensions. A server that sends links by email uses `/password?token=`, `/verify-email?token=` and `/unsubscribe?token=`.
- The API contract, the specification, the project status and the interface guide are in English. The French versions of the guides end in `.fr.md`.
- Fix: an account created on the English site no longer starts in French.
- Fix: the demo assistant understands questions asked in English.
- Terminal tools have a new pixel art look and always speak English, whatever the language of the computer. `NO_COLOR` turns the colors off. `pnpm dev:api` takes `--empty` and `--data`; the old French names still work.
- Sign in with GitHub, when the server has a GitHub app.
- OAuth apps: a page shows what an app asks for, what it could change and where you go next, before you accept or refuse.
- The website shows English when the browser doesn't ask for a language. French browsers still get French.

### 29 December 2026

- Plugin for Neovim 0.9 or later: coding time, lines typed or unknown, masking, offline queue, a window with your day and the time for your status line. It needs Node.js 20. `pnpm demo:neovim` builds it and explains how to load it. Linking agents and measuring builds are not part of it yet.
- Invoices: Central European, Vietnamese, Greek and Cyrillic names now print correctly in the PDF and can be copied. The website says beforehand which characters it can't print, such as Japanese ones.
- Fix: on a phone, the button at the bottom of long windows, such as "New invoice", was out of reach.
- Fix: around midnight, or when the server is in another time zone, the website no longer starts with the wrong day. Thanks to @COCOUVI.
- VS Code extension and JetBrains plugin: builds and tests count as building and running tests, at most 15 minutes each and only while the window is in front of you. Commands and output are never read.
- Browser extension: menu pages of GitHub, Codeberg and Bitbucket no longer create fake projects. Thanks to @wakashegepromax.
- Tests of the main screens in a real browser, on a desktop and a phone size: `pnpm test:e2e`. They also run on every pull request.
- More test file names count as writing tests, in VS Code and JetBrains IDEs. Thanks to @rajatkolhapure.
- Plugin for JetBrains IDEs (IntelliJ IDEA, PhpStorm, WebStorm, PyCharm… 2024.3 or later): the same measurements, masking, offline queue, widgets and agent linking as the VS Code extension. `pnpm demo:jetbrains` builds it and explains how to install it. It isn't on the JetBrains Marketplace yet.
- Both extensions now ship the licenses of the libraries and fonts they include, in `THIRD_PARTY_NOTICES.txt`.
- New pages: `PRIVACY.md` says what the software collects, and `docs/reviewing.md` how pull requests are checked. Contributors now agree to the Developer Certificate of Origin.
- VS Code extension: link Codex, next to Claude Code, with "Tickwise: Link an agent". Only its measurements are sent. Its logs, which contain commands and their output, are never linked.
- Fix: Claude Code was sending its measurements to the wrong address on the server. If you linked it before, run "Tickwise: Link an agent" again.
- Docker: `docker compose up --build` starts the website and the test server. The website image also runs alone in front of your own API.
- Installable app: the website installs on phones and computers, with a clear page when the server can't be reached. No account data is kept on the device. A new "Apps" settings page gathers the app and both extensions.
- Fix: signing in now works on a local network without https.
- Browser extension for Chrome, Edge, Brave and Opera: working time on the sites you choose, with no access to any other. The Firefox build has not been tried yet. `pnpm demo:browser` builds it.
- English and French: the website, the VS Code extension, invoices, reports and the test server. The website follows the browser until you choose a language. The extension follows VS Code.
- Website: every main screen, a 3D landing page and a phone layout, with sample data.
- Website, next versions: day journal with meetings, free date analysis, API keys and machines, WakaTime import, export, correction rules, reports, public profile and badges, integrations, leaderboards, team roles and dashboards, invoices with PDF, webhooks and OAuth apps. All of it runs on sample data or the test server until the API exists.
- Website: every control now comes from HeroUI v3, with French calendars and 24-hour times. A test keeps native controls out.
- Test server: weekly goals follow the first day of the week, and goals can be filtered by language. Thanks to @rajatkolhapure.
- VS Code extension: today's branches in the current project, and commands to open the project and the day journal.
- VS Code extension: time tracking, offline queue, masking, status bar and six widgets.
- Test server that follows the API contract, and `pnpm demo` to run it with the site.
- `demo` branch with editable sample data.
- Licenses, contribution guides and automatic checks.
