# Sample data

English | [Français](donnees-de-base.md)

The `demo` branch has a `data/` folder. It holds made-up data in JSON files that you can edit. `pnpm demo` loads them into the test server, which computes every figure from them.

To load a different folder: `pnpm dev:api --donnees my-folder`.

## Dates

Dates are relative, so the data stays up to date. Each activity or session line uses one of these two shapes:

- `"days_ago": 3, "start": "09:15"`: three days ago, at 9:15 in the timezone set in `settings.json`;
- `"minutes_ago": 90`: an hour and a half ago. Today uses this shape so it is never empty.

## Files

Every file is optional.

| File | Content |
| --- | --- |
| `settings.json` | Account settings, as in the contract: `timezone`, `idle_timeout_minutes`… |
| `projects.json` | `name`, and optionally `color`, `hourly_rate`, `repository` |
| `activity.json` | Your work, one block per line |
| `ai-sessions.json` | Agent sessions |
| `goals.json` | Goals, as in the contract, with `projects` for project names |
| `team.json` | The team, shared projects, budget and each member's typical day |

**An activity block** requires `project`, `file` and `minutes`. It accepts `branch`, `language`, `editor`, `machine`, `category`, `human_lines`, `ai_lines` and `unknown_lines`. It becomes one heartbeat every two minutes, in the exact format the extension sends. Two blocks less than 15 minutes apart count as a single continuous stretch of work.

**An agent session** requires `tool` and `project`. It accepts `minutes`, `branch`, `model`, `cost_usd`, `lines` and `tokens`. Without `minutes`, it is still running. A session does not know its files or its languages, so agent time is zero in both of those breakdowns.

## For the Laravel API

A seeder can read the same files. `tools/seed.mjs` shows how to convert them into heartbeats and sessions, and `tools/seed.test.mjs` gives expected results.

IDs stay stable from one run to the next. Dates, however, follow the day of the run: empty the database before running a seeder again.

## Keeping the branch up to date

`demo` receives `main` by merge. It is never merged back into `main`.

```bash
git switch demo
git merge main
git push
```
