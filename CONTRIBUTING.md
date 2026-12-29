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
| `pnpm test` | All the tests |
| `pnpm typecheck` | Type checking |
| `pnpm build` | Builds the site and the extension |
| `pnpm package:vscode` | Creates `apps/vscode/dist/tickwise.vsix` |
| `pnpm demo:browser` | Builds the browser extension and explains how to load it |

## Which branch?

- **`main`** is the project. Start your branch from it and open your pull request against it.
- **`demo`** is `main` plus the `data/` folder of sample data. Target it only to improve that data. It receives `main` through merges and is never merged back.

## Send a change

1. For a big change, open an issue first so we can agree on the direction.
2. Create a branch named after the work, for example `fix-offline-queue`.
3. Add a test when behaviour changes.
4. Run `pnpm typecheck`, `pnpm test` and `pnpm build`.
5. Open the pull request, with screenshots if the interface changes. Write `Fixes #12` with the issue's number, so it closes by itself.

To run the tests of one part only: `pnpm --filter tickwise test` (VS Code), `pnpm --filter @tickwise/browser test`, `pnpm --filter @tickwise/web test`, `pnpm --filter @tickwise/core test`, or `node --test tools/*.test.mjs` for the test server.

## Rules that protect the project

- Orange is always human work. Blue is always agent work.
- Never send or store code, prompts or keystrokes. Masking happens on the user's machine, before sending.
- A line whose author isn't certain is "unknown", never credited to AI by default.
- An API route changes in `packages/contract/openapi.yaml` first, then in the code.
- Every visible text exists in French and English. Write the French in `t('…')`, or `words({…})` for a constant, then add the English to the nearest `english.ts`. A test lists what is missing.
- The interface is original. Don't copy another product's screens, text or logo.
- Commits are authored by people. Don't add an AI tool as author or co-author.
- Never commit a password, key or `.env` file.

The interface rules are in [docs/interface.md](docs/interface.md) (French).

## Working on the API

The Laravel API goes in `apps/api`. The contract is the reference, and `tools/mock-api.mjs` shows the behaviour the site and extension expect. The JSON files on the `demo` branch can feed its seeders: see [docs/sample-data.md](docs/sample-data.md) ([French](docs/donnees-de-base.md)).

## License of your work

Your contribution is published under the license of the folder it touches: MIT for `apps/vscode`, `apps/browser`, `packages/core` and `packages/contract`, AGPL-3.0 for the rest. You keep your copyright.

Everyone taking part follows the [code of conduct](CODE_OF_CONDUCT.md).
