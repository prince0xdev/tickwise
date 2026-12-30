# Connect your other tools

Tickwise can bring in your history, and work with your repositories, your calendar, your channels and your agents.

> These screens are built and tried with the test server only. Real accounts will be connected once the server exists.

## Bring your WakaTime history

1. In your WakaTime settings, ask for the "heartbeats" export.
2. In Tickwise, open Settings, "Import and export", and drop the JSON file there.
3. Check the number of days found, then import.

The file is read on your computer before it is sent. Importing it twice never counts anything twice.

## Take your data with you

The same screen prepares an export in CSV or JSON: the total for each day, or every activity signal. You can also erase a period there.

## Repositories, calendar and Slack

In Settings, "Integrations", you can connect:

- **GitHub and GitLab**, to see the time spent per commit and per pull request;
- **Google and Microsoft calendars**, to see your meetings next to your work;
- **Slack**, to get your report in a channel.

Tickwise reads repository names, commits and meeting times. Never your code.

## The assistant

It answers questions such as "Where did my time go this week?", and shows the figures it used. You choose the model in Settings, "Assistant and MCP": a provider with your own key, or a compatible server on your machine, such as Ollama.

Only your question and your statistics go to that model. Without one, the rest of Tickwise works the same.

## Your agents, through MCP

Your agent can read your time, never write it. The same settings page gives you the configuration to copy. Create a read-only key for it.

## Webhooks

In Settings, "Developers", give an https address. Tickwise will call it when something happens: a goal is met, an AI budget threshold is passed, a report is ready.

Each call is signed. Check the signature with the secret shown when you create the webhook, so nobody can pretend to be your server.
