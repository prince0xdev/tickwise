# Contributing to Tickwise

English | [Français](CONTRIBUTING.fr.md)

Thanks for being here. You can write issues and pull requests in English or French.

## Find something to do

- [Good first issues](https://github.com/prince0xdev/tickwise/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) are small and say where to look, what to change and how to check it.
- [Help wanted](https://github.com/prince0xdev/tickwise/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22) covers bigger work. Describe your plan in a comment before you start.
- [No code needed](https://github.com/prince0xdev/tickwise/issues?q=is%3Aissue+is%3Aopen+label%3A%22no+code+needed%22): testing, writing and translating.

Leave a comment on the issue you want, so two people don't do the same work. If you stop, say so: nobody minds. Stuck? Ask in the issue, or open a draft pull request and show where you are.

Every issue is in English, with a short summary in French.

## Set up

You need Node.js 22 or later and pnpm 10.

```bash
git clone https://github.com/prince0xdev/tickwise.git
cd tickwise
pnpm install
pnpm dev
```

| Command | What it does |
| --- | --- |
| `pnpm dev` | The site with built-in sample data, no server needed |
| `pnpm demo` | The site connected to the test server |
| `pnpm demo:vscode` | Builds the extension and installs it in your editor |
| `pnpm dev:api` | The test server alone, on port 8000 |
| `pnpm test` | All the tests, except the screens |
| `pnpm test:e2e` | Builds the site, then tries the main screens in a real browser, on a desktop and a phone size |
| `pnpm typecheck` | Type checking |
| `pnpm docs:api` | Updates the documentation's list of routes, after a change in the contract |
| `pnpm build` | Builds the site and the extension |
| `pnpm package:vscode` | Creates `apps/vscode/dist/tickwise.vsix` |
| `pnpm demo:jetbrains` | Builds the JetBrains plugin and explains how to install it. Needs Java 21 |
| `pnpm demo:neovim` | Builds the Neovim plugin and explains how to load it |
| `pnpm demo:browser` | Builds the browser extension and explains how to load it |

## Which branch?

- **`main`** is the project. Start your branch from it and open your pull request against it.
- **`demo`** is `main` plus the `data/` folder of sample data. Target it only to improve that data. It receives each push to `main` by itself (`.github/workflows/demo.yml`) and is never merged back.

## Send a change

1. For a big change, open an issue first so we can agree on the direction.
2. Create a branch named after the work, for example `fix-offline-queue`.
3. Add a test when behaviour changes.
4. Run `pnpm typecheck`, `pnpm test` and `pnpm build`.
5. Tell people: add a line under today's date in `CHANGELOG.md`. If a feature moves forward, change its status in `ROADMAP.md` and `ROADMAP.fr.md`. The documentation shows these files as they are. If something works differently, update its page in `apps/web/content/docs`.
6. Open the pull request, with screenshots if the interface changes. Write `Fixes #12` with the issue's number, so it closes by itself.

To run the tests of one part only: `pnpm --filter tickwise test` (VS Code), `pnpm --filter @tickwise/browser test`, `pnpm --filter @tickwise/neovim test` (part of it is skipped if Neovim isn't installed), `pnpm --filter @tickwise/web test`, `pnpm --filter @tickwise/core test`, or `node --test tools/*.test.mjs` for the test server.

The screen tests need a browser once: `pnpm --filter @tickwise/web exec playwright install chromium`. To use one you already have, set `CHROMIUM_PATH`. They live in `apps/web/e2e`, find elements by role and name, and fail on any browser error or page wider than the screen. Run them when you change a screen: the checks on GitHub do too.

## Rules that protect the project

- Orange is always human work. Blue is always agent work.
- Never send or store code, prompts or keystrokes. Masking happens on the user's machine, before sending.
- A line whose author isn't certain is "unknown", never credited to AI by default.
- An API route changes in `packages/contract/openapi.yaml` first, then in the code.
- Every visible text exists in English and French. Write the English in `t('…')`, or `words({…})` for a constant, then add the French to the nearest `french.ts`. A test lists what is missing. You don't speak French? Say so in your pull request, and we'll translate.
- The interface is original. Don't copy another product's screens, text or logo.
- Commits are authored by people. Don't add an AI tool as author or co-author.
- Never commit a password, key or `.env` file.

The interface rules are in [docs/interface.md](docs/interface.md).

## Working on the API

The Laravel API goes in `apps/api`. The contract is the reference, and `tools/mock-api.mjs` shows the behaviour the site and extension expect. The JSON files on the `demo` branch can feed its seeders: see [docs/sample-data.md](docs/sample-data.md) ([French](docs/donnees-de-base.md)).

The API must answer as `packages/contract/openapi.yaml` says. Start your server, then run:

```bash
pnpm check:server http://localhost:8000
```

It tries the 46 routes of v0.1 and lists what passes, what to fix and what isn't written yet, so you can use it from the first route. It checks the answers, the permissions, the duplicates, the time calculation and that one person never sees another's data. It creates two accounts of its own, uses only them, then deletes them. For a server that isn't on your computer or your network, add `--remote`.

## Publish a version

For maintainers. The number is the same everywhere: `package.json` of each app, `packages/core`, and `apps/jetbrains/gradle.properties`.

1. Check that the lines of `CHANGELOG.md` made by contributors end with `Thanks to @name.`: the page of the version thanks them from there. Then rename `## Unreleased` to the version, for example `## v0.1.0-preview.2`. Merge it.
2. Run `pnpm release` and open the link it shows. Read the page, then click "Publish release".
3. `release.yml` builds the extensions from that version and adds them, with their SHA-256 fingerprints. It refuses a version whose numbers don't match.

The next change starts a new `## Unreleased` at the top of the changelog.

## Legal

- **You keep your copyright.** Your contribution is published under the license of the folder it touches: MIT for `apps/vscode`, `apps/browser`, `apps/jetbrains`, `apps/neovim`, `packages/core` and `packages/contract`, AGPL-3.0 for the rest.
- **You certify its origin.** By opening a pull request, you agree to the [Developer Certificate of Origin](DCO): you wrote this work, or you have the right to give it under that license. If your employer owns what you write, get their agreement first.
- **Say where the rest comes from.** Name any code, image, font or text that isn't yours, with its source and license. Nothing without a clear license.
- **You answer for every line**, whatever tools you used. You must be able to explain it.
- **It stays public.** Your name, your email in Git and your messages remain visible. GitHub can give you a [private address](https://docs.github.com/en/account-and-profile/how-tos/email-preferences/setting-your-commit-email-address).

## What we refuse

We close these without a long discussion, and may block and report the account:

- code that hides what it does, downloads or runs something unexplained, or collects data;
- a new package, a change to the checks, the build or the install scripts without a reason;
- automated, mass or copied pull requests that nobody can explain;
- pressure to merge quickly, or requests for access or keys.

Maintainers read the code before running it, and can refuse a contribution. [docs/reviewing.md](docs/reviewing.md) shows what they check.

Everyone taking part follows the [code of conduct](CODE_OF_CONDUCT.md).
