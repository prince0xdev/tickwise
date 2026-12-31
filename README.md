<p align="center"><img src="docs/brand/images/05_repository_banner.jpg" alt="Tickwise. Every tick counts." width="760"></p>

<p align="center"><b>Your coding time and your AI agents' work, on the same scale.</b><br>Open source, built to run on your own server.</p>

<p align="center">
  <a href="https://github.com/prince0xdev/tickwise/actions/workflows/ci.yml"><img src="https://github.com/prince0xdev/tickwise/actions/workflows/ci.yml/badge.svg" alt="Checks"></a>
  <a href="#license"><img src="https://img.shields.io/badge/license-AGPL--3.0%20%2B%20MIT-FF5A1F" alt="License: AGPL-3.0 and MIT"></a>
  <a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/contributions-welcome-0F8AC4" alt="Contributions welcome"></a>
</p>

<p align="center">English | <a href="README.fr.md">Français</a></p>

![The Tickwise dashboard: coding time, agent time and estimated cost for the day](apps/web/public/images/overview.webp)

> [!IMPORTANT]
> Tickwise is under construction. The site and the VS Code extension work today with sample data. The server that stores real data is not written yet, so you can't track your own time for now. The interface is in English and French.

## What it does

- **Two clocks, never mixed.** Your time is orange. Your agents' time is blue. Three agents working for one hour count as 3 h of agent time and 1 h on the calendar.
- **An honest cost.** AI cost is an estimate based on tokens and the price of the day, and the interface says so.
- **An honest author.** When Tickwise isn't sure who wrote a line, it says "unknown".
- **Private by design.** Your code, prompts and keystrokes never leave your machine. File, branch and project names can be masked before anything is sent.
- **In your editor.** Today's time sits in the VS Code status bar, with six widgets in your theme's colours.

![Tickwise inside VS Code: the side panel and the full tab](apps/web/public/images/vscode-en.webp)

## Try it

You need [Node.js 22](https://nodejs.org) or later and [pnpm 10](https://pnpm.io/installation).

```bash
git clone -b demo https://github.com/prince0xdev/tickwise.git
cd tickwise
pnpm install
pnpm demo
```

The terminal shows everything you need: the address, the account and the next steps. Open <http://localhost:3000/sign-in> and click "Enter with the demo account". The account is `demo@tickwise.test` with the password `tickwise`; no other account works here.

The `demo` branch is `main` plus a `data/` folder: two months of sample activity in plain JSON files. Change a line, restart, and the charts follow. The format is described in [docs/sample-data.md](docs/sample-data.md) ([French](docs/donnees-de-base.md)).

On the `main` and `demo` branches, `pnpm demo` first brings the latest version. It never overwrites your files: if one is in the way, it says what to do. `TICKWISE_NO_UPDATE=1` turns this off.

To try the VS Code extension, keep `pnpm demo` running and open a second terminal:

```bash
pnpm demo:vscode
```

This builds the extension and installs it. In VS Code, press Ctrl+Shift+P (Cmd+Shift+P on Mac) and run "Tickwise: Try the demo". For another editor, add its command name, for example `pnpm demo:vscode cursor`.

To install an extension without building it, download it from the [versions page](https://github.com/prince0xdev/tickwise/releases).

For a JetBrains IDE, run `pnpm demo:jetbrains` (it needs Java 21) and follow the steps it shows.

![Tickwise inside IntelliJ IDEA: the full tab and the side panel](apps/web/public/images/jetbrains-en.webp)

For Neovim, run `pnpm demo:neovim`. See [its guide](apps/neovim/README.md).

![Tickwise inside Neovim: the day in a small window](apps/web/public/images/neovim-en.webp)

For the browser extension, run `pnpm demo:browser` and follow the steps it shows. It measures only the sites you choose.

With Docker, nothing else to install:

```bash
docker compose -f compose.demo.yaml up --build   # to try it: sample data, forgotten when it stops
docker compose up --build                        # to use it: your account, your data, kept in Docker volumes
```

Then open <http://localhost:3000>. The second one has the features of v0.1 so far: see [Host it yourself](apps/web/content/docs/en/self-hosting.md). To run the website alone against your own API, build the image with `docker build -t tickwise-web .` and set `TICKWISE_API_URL`.

On a phone or a computer, Tickwise also installs as an app: Settings, then Apps.

## What's inside

| Folder | Content | Status |
| --- | --- | --- |
| `apps/web` | Website, Next.js and HeroUI | Screens done |
| `apps/vscode` | VS Code extension | Done, tested against the test server |
| `apps/browser` | Browser extension, HeroUI | Done for Chrome and its cousins, Firefox not tried yet |
| `apps/jetbrains` | Plugin for IntelliJ IDEA, PhpStorm, WebStorm, PyCharm… | Done, tested against the test server |
| `apps/neovim` | Neovim plugin, Lua and Node.js | Done, tested against the test server |
| `apps/api` | Laravel API | v0.1 written, the rest to come |
| `packages/core` | Time calculation, masking, API client | Tested |
| `packages/contract` | OpenAPI 3.1 contract | Reference for every part |
| `tools` | Test server that follows the contract | Tested |

What comes next is in the [roadmap](ROADMAP.md). The documentation is on the website itself, at `/docs`: run `pnpm dev`, then open <http://localhost:3000/docs>.

## Contributing

Bug reports, ideas and pull requests are welcome, in English or French. No server or account is needed: `pnpm install`, then `pnpm dev`.

- **First time here?** Pick a [good first issue](https://github.com/prince0xdev/tickwise/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22). Each one says where to look and when it is done.
- **Want something bigger?** See [help wanted](https://github.com/prince0xdev/tickwise/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22).
- **Not a developer?** Some issues need [no code](https://github.com/prince0xdev/tickwise/issues?q=is%3Aissue+is%3Aopen+label%3A%22no+code+needed%22): testing, writing, translating.

[CONTRIBUTING.md](CONTRIBUTING.md) explains the rest. Thank you to [everyone who has contributed](https://github.com/prince0xdev/tickwise/graphs/contributors). Please report security problems [privately](SECURITY.md).

## License

- The website, the API and everything not listed below: [AGPL-3.0](LICENSE). If you host a modified version, you must share its source code.
- `apps/vscode`, `apps/browser`, `apps/jetbrains`, `apps/neovim`, `packages/core` and `packages/contract`: [MIT](packages/core/LICENSE).
- The fonts in `apps/web/app/fonts` and `packages/core/fonts`: SIL Open Font License 1.1, with their texts next to them.

Tickwise comes without any warranty, as its licenses say. They cover the code. They don't give the right to present a modified version as the official Tickwise. The name is a working title and may change.

WakaTime, VS Code, GitHub, Claude Code, Codex and the other names mentioned belong to their owners. Tickwise is independent and not affiliated with them.

What the software collects, and who is responsible for it: [PRIVACY.md](PRIVACY.md).
