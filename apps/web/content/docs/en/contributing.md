# Take part

Tickwise is built in the open. You can help with code, tests, translations or a good bug report, in English or in French.

## Choose something

- [Good first issues](https://github.com/prince0xdev/tickwise/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) say where to look and when they are done.
- [No code needed](https://github.com/prince0xdev/tickwise/issues?q=is%3Aissue+is%3Aopen+label%3A%22no+code+needed%22) is for testing, writing and translating.
- [The roadmap](/docs/roadmap) shows what is missing.

Leave a comment on the issue you want, so two people don't do the same work.

## Run the project

```bash
git clone https://github.com/prince0xdev/tickwise.git
cd tickwise
pnpm install
pnpm dev
```

This starts the website with sample data, without any server.

## The code

| Folder | What it holds |
| --- | --- |
| `apps/web` | The website and this documentation |
| `apps/vscode`, `apps/jetbrains`, `apps/neovim`, `apps/browser` | The extensions |
| `packages/core` | The shared rules: time, masking, API client |
| `packages/contract` | The API contract, which every part follows |
| `tools` | The test server and the build tools |

## Check a server

Working on the API? This command tries a server and lists what follows the contract, what to fix and what isn't written yet:

```bash
pnpm check:server http://localhost:8000
```

It creates two accounts of its own, uses only them, then deletes them.

## Before you send it

```bash
pnpm typecheck
pnpm test
pnpm build
```

A change in behaviour comes with its test, a line in `CHANGELOG.md` and, if a feature moves forward, its new status in `ROADMAP.md` and `ROADMAP.fr.md`. That is how everyone sees the same progress [here](/docs/whats-new).

## Improve this documentation

Each page is a Markdown file in `apps/web/content/docs/en`, with its translation in `fr`. A link at the bottom of every page opens it on GitHub. If you don't speak French, say so in your pull request, and we will translate.

[CONTRIBUTING.md](https://github.com/prince0xdev/tickwise/blob/main/CONTRIBUTING.md) has all the rules, and who owns what you write.
