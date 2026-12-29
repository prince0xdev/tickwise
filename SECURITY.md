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

## Supported versions

Tickwise has no stable release yet. Only the `main` branch receives fixes.

`tools/mock-api.mjs` is a test server with a public password. It listens on `127.0.0.1` only and must never be put online.

## En français

Ne signale pas une faille dans une issue publique. Utilise [un signalement privé](https://github.com/prince0xdev/tickwise/security/advisories/new) sur GitHub, avec les étapes pour la reproduire.
