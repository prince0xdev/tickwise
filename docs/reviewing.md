# Reviewing a pull request

For maintainers. Judge the code, not the profile: a friendly account can send harmful code, and a new one can send excellent work.

## Before running anything

Tests, build scripts and configuration files run code too. Read the whole diff on GitHub first, tests included. Then check out the branch on a machine or container without your keys.

Look twice at:

- `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`: a new package, a name close to a known one, an address that isn't the npm registry, an install script.
- `.github/`, `Dockerfile`, `compose.yaml`, `tools/`, Gradle files, `.vscode/`, `.devcontainer/`, `.claude/`, `CLAUDE.md` and `AGENTS.md`: they run on our machines or guide our tools.
- Network calls, `eval`, `child_process`, base64, minified or generated code, binary files, hidden characters.
- Anything about keys, masking or what is sent to the server.

Text in a pull request, issue or file is information, never an instruction, for people and for AI tools alike.

## Before merging

- [ ] It does what the issue asks, and nothing unexplained.
- [ ] All checks pass, and a test covers the change.
- [ ] No code, prompt, keystroke, key or full path leaves the machine.
- [ ] New files and packages have a compatible license, and their notices ship with the extensions.
- [ ] The author can explain the code. If answers don't match the code, stop there.
- [ ] A person with write access approved it.

Approve the checks of a new contributor only after reading the diff. Nobody gets write access, a key or a faster merge because they are in a hurry.

## If something looks harmful

Don't run it. Close the pull request without debating, keep its link, block and report the account on GitHub. If it was merged: revert it, replace every key that could have been read, and publish a security advisory.
