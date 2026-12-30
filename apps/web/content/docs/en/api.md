# Use the API

Everything Tickwise shows is available through its API. You can send activity from another tool, or read your statistics.

> The real server isn't written yet. The examples below work with the test server, which `pnpm dev:api` starts on port 8000. It doesn't answer every route.

## Get a key

On the website, open Settings, "Keys and machines", then "New key". Give each tool its own key, with only the permissions it needs. The key is shown once.

The test server accepts the key `tw_test_demo`. Send it in the `X-API-Key` header:

```bash
curl -H "X-API-Key: tw_test_demo" \
  http://localhost:8000/api/v1/stats/today
```

Never put a real key in your code or in a public repository.

## Send activity

Send 1 to 100 heartbeats at a time. `time` is in Unix seconds, and `id` is a UUID you create. If you send the same one twice, it counts once.

```bash
curl -H "X-API-Key: tw_test_demo" \
  -H "Content-Type: application/json" \
  -d "{\"heartbeats\": [{
    \"id\": \"$(uuidgen)\",
    \"time\": $(date +%s),
    \"type\": \"file\",
    \"entity\": \"src/app.ts\",
    \"project\": \"tickwise\",
    \"language\": \"TypeScript\"
  }]}" \
  http://localhost:8000/api/v1/heartbeats/batch
```

`entity` is the file's path. Hide what must stay private before you send it, and never send its content.

## Read your statistics

```bash
curl -H "X-API-Key: tw_test_demo" \
  "http://localhost:8000/api/v1/stats/summary?from=2026-12-01&to=2026-12-31"
```

`human_seconds` is your time. `agent_seconds` adds up the time of every agent, and `agent_wall_seconds` is their time on the calendar. `ai_cost_usd` is an estimate.

## Good to know

- **Dates** are in UTC. `from` and `to` are whole days, both included, in the account's time zone.
- **Durations** are in whole seconds.
- **Lists** come page by page. Pass `next_cursor` back as `cursor`, until it is `null`.
- **Too many requests?** The answer is a 429, and `Retry-After` says how long to wait.
- **Coming from WakaTime?** Some of its routes are planned under `/api/wakatime/v1`, so that its tools can send to Tickwise.

## When something goes wrong

Errors always have the same shape. Rely on `code`: the text can change, and follows the person's language.

```json
{
  "type": "about:blank",
  "title": "Missing key or session.",
  "status": 401,
  "detail": "Missing key or session.",
  "code": "unauthenticated",
  "request_id": "75117021-2c16-4bbc-8694-c70235dacd7d"
}
```

## An app for other people

Don't ask people for their key. Use OAuth 2.0 with PKCE: create your app in Settings, "Developers", then send the person to `/api/v1/oauth/authorize`. They see what your app asks for, and can take it back at any time.

[Every route](/docs/api-reference) is listed with its permission and its fields.
