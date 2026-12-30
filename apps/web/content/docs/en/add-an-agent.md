# Add an AI agent

Tickwise can measure an agent if the agent says what it does. This guide shows how to add one without leaking anything.

## 1. Find out what it sends

Many agents can export OpenTelemetry. Look in its documentation for the address, the headers and the options that turn content off.

Then check for yourself. Run it in a throwaway project, with a fake model if you can, and send its export to a small local server. Put unique words in the prompt, the code, the file names, the branch and the email. Search for them in everything it sent.

> Never test with a real project. If one of your words comes out, that is exactly what would have leaked.

[Agent exports](https://github.com/prince0xdev/tickwise/blob/main/docs/agent-exports.md) keeps the results for each agent, even when the answer is no.

## 2. Decide if it can be linked

| It must | Why |
| --- | --- |
| Send numbers without prompts, code, commands or answers | They never leave the computer |
| Not name the repository or the branch, or let us turn that off | Our masking can't reach what the agent sends itself |
| Not send the account's email | Nobody agreed to it |
| Accept our `X-API-Key` header | Otherwise the server can't know whose it is |

If one of these fails, don't link it. Write down why, so nobody has to search again.

## 3. Choose the way in

**With OpenTelemetry**, send the metrics to `/api/v1/otlp/v1/metrics`. Leave traces off, and logs too unless you checked that they hold no content.

**With a small program**, for example a hook the agent runs, use the API. First the session:

```bash
curl -X PUT -H "X-API-Key: tw_test_demo" \
  -H "Content-Type: application/json" \
  -d '{
    "external_id": "run-42",
    "tool": "other",
    "started_at": "2026-12-30T09:00:00Z",
    "model": "my-model",
    "project": "tickwise"
  }' \
  http://localhost:8000/api/v1/ai/sessions
```

Send it again with `ended_at` when the session ends. Tokens go to `/api/v1/ai/usage/batch`, which the test server doesn't simulate yet.

## 4. Read its numbers

Add a reader in `packages/core/src`, next to `codex.ts` and `copilot.ts`. Keep a real export in `packages/core/test/fixtures`, without personal data, and test against it.

Watch for these traps:

- **Running totals.** Some agents repeat their total since the start. Count only the difference.
- **The same number twice**, under an old name and a new one.
- **Cached tokens**, sometimes already inside the input tokens.
- **Sub-agents**, whose time is already inside the main agent's.

## 5. Link it from the editors

The link is written twice, in TypeScript for VS Code and in Kotlin for JetBrains. Both must do the same thing:

- say what will be sent, and ask first;
- keep the person's other settings;
- be able to undo everything;
- warn if a setting would send content.

## 6. Send your pull request

Update this documentation, `docs/agent-exports.md` and the tests. Say what you really tried, and with which version. [CONTRIBUTING.md](https://github.com/prince0xdev/tickwise/blob/main/CONTRIBUTING.md) explains the rest.
