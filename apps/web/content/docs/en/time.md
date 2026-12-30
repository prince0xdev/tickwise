# How time is counted

Tickwise doesn't run a stopwatch. It looks at small signs of activity and works out the time between them.

## The heartbeat

While you work, the extension notes a heartbeat: an instant, a file and a project. It does so when you change file, when you save, or every 2 minutes of activity in the same file.

## From heartbeats to time

1. The heartbeats are sorted by time.
2. If two of them are 15 minutes apart or less, the time between them counts.
3. If they are further apart, you were away. The time between them doesn't count.
4. Days are cut at midnight, in your time zone.

You can change the 15 minutes in Settings, "Time".

> Example: 2 minutes of code, a 13-minute break, then 1 minute of code. That makes 16 minutes with a limit of 15, but only 3 minutes with a limit of 10.

## Whose lines are they?

| What happens | Counted as |
| --- | --- |
| You type | Yours |
| Several lines arrive at once: a paste, a reformat, an agent's edit | Unknown |
| The agent itself reports lines | The agent's |

Tickwise prefers "unknown" to a wrong guess.

## Fix a mistake

In Settings, "Corrections", a rule can rename a project, sort an activity elsewhere or leave it out. You see its effect before you save it.
