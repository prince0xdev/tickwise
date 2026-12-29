# Security

## Report a vulnerability

Don't open a public issue. Use [a private report](https://github.com/prince0xdev/tickwise/security/advisories/new) on GitHub.

If that page isn't available, open an issue that only says you have a security report, without any detail, and a maintainer will open a private channel.

Please include the version or commit, the steps to reproduce, and the impact. We'll credit you in the fix if you want.

## What matters most here

- Code, prompts or keystrokes leaving a user's machine.
- A masked file, branch or project name being sent.
- Reading another person's or team's data.
- An API key or session token leaking.

- Harmful code arriving through a pull request or a package.

## Research in good faith

Test only on your own installation and your own data. Don't slow down a server, read someone else's data or publish the problem before a fix. If you follow these rules, we won't take legal action against you. We can't speak for people who run their own Tickwise server: ask them first.

## Pull requests

Every pull request is read before it runs, and its checks have no secret and no write access. See [docs/reviewing.md](docs/reviewing.md).

## Supported versions

Tickwise has no stable release yet. Only the `main` branch receives fixes.

`tools/mock-api.mjs` is a test server with a public password. It listens on `127.0.0.1` only and must never be put online.

## En français

Ne signale pas une faille dans une issue publique. Utilise [un signalement privé](https://github.com/prince0xdev/tickwise/security/advisories/new) sur GitHub, avec les étapes pour la reproduire.
