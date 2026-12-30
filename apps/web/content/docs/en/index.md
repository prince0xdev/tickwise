# What Tickwise is

Tickwise measures your coding time and your AI agents' time, and shows them on the same scale. It is open source, and made to run on your own server.

> Tickwise is under construction. The website and the extensions work today with sample data. The server that stores real data isn't written yet, so you can't track your own time for now.

## How it fits together

| Part | What it does | State |
| --- | --- | --- |
| Extensions | Notice when you work, hide what you want to hide, then send | Work with the test server |
| Server | Receives the activity, works out the time, keeps the data | Being written |
| Website | Shows your days, projects, agents and goals | Works with the test server |

Everything talks to your server, and only to it. There is no central Tickwise server, and the project receives no data from you.

## Two clocks

Your own time is **orange**. Your agents' time is **blue**. They are never added together: an agent that works while you read counts on its own clock.

When Tickwise isn't sure who wrote a line, it says "unknown". It never guesses in favour of the AI.

## Where to go next

- New here? [Try it with sample data](/docs/install). It takes a few minutes.
- Curious about what leaves your computer? Read [the privacy page](/docs/privacy).
- Want to build something on top? Start with [the API](/docs/api).
