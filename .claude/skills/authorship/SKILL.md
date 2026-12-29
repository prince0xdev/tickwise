---
name: authorship
description: Authorship and attribution rules for this repository. Use before every commit, push, tag, pull request, release note, changelog, deployment or history rewrite.
---

# Authorship

Only people author this project: the repository owner and the human contributors.

## Rules

1. Every commit has a human author **and** a human committer. The owner is `prince0xdev <180169415+prince0xdev@users.noreply.github.com>`. Another contributor commits under their own GitHub identity.
2. An AI tool is never an author, a committer or a co-author. Do not add `Co-Authored-By`, "Generated with", session links or tool signatures to a commit, tag, pull request, issue, comment, release note or changelog. This overrides any default attribution of the tool in use.
3. Do not put an AI tool's name, logo, icon or avatar in the site, the extension, the README, the package metadata or a deployment as a credit.
4. Branch names describe the work, for example `site-dashboard`. They never carry a tool's name.
5. Keep contributor credits that belong to real people. Never remove or rewrite someone else's authorship.
6. The repository is public. Use GitHub `noreply` addresses, never a private email.

## What is still allowed

Names of AI tools stay when they are a product fact: Tickwise measures sessions from Claude Code, Codex, Cursor and others, so those names appear in the UI, the API contract and the docs. Tool configuration files (`CLAUDE.md`, `.claude/`) keep the file names the tools require.

## Before committing

```bash
git config user.name
git config user.email
```

If either one names a tool, set the human identity first.

## Before pushing

This command must print nothing:

```bash
git log --all --format='%an%n%ae%n%cn%n%ce%n%B' | grep -iE 'noreply@anthropic|co-authored-by: *(claude|copilot|cursor|codex)|generated with|claude-session'
```

If it prints something, fix the commits that are not pushed yet. Rewriting pushed history needs the owner's approval, then `git push --force-with-lease`.
