# Connect your other tools

Tickwise can bring in your history, and work with your repositories, your calendar, your channels and your agents.

> These screens are built and tried with the test server only. Real accounts will be connected once the server exists.

## Bring your WakaTime history

1. In your WakaTime settings, ask for the "heartbeats" export.
2. In Tickwise, open Settings, "Import and export", and drop the JSON file there.
3. Check the number of days found, then import.

The file is read on your computer before it is sent. Importing it twice never counts anything twice.

## Use a tool made for WakaTime

Editors without a Tickwise extension, such as Vim, Emacs, Sublime Text or Xcode, can send with their WakaTime plugin.

1. Open Settings, "Keys and machines", then "New key", and choose "A tool made for WakaTime".
2. Copy the text shown into the `.wakatime.cfg` file of your home folder, in place of the same lines.
3. Restart your editor.

> These tools don't read Tickwise's masking rules. The text you copy holds the choices you made here: if you change them later, change that file too. It also asks them not to send the full path of your folders.

Your time then goes to Tickwise instead of WakaTime. To keep both, leave your own address and key in `[settings]`, add `hide_project_folder = true` there so the full path of your folders isn't sent, then add this with your Tickwise address and key:

```ini
[api_urls]
.* = https://tickwise.example.com/api/wakatime/v1|YOUR_KEY
```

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
