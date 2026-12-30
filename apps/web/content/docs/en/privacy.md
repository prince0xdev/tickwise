# What leaves your computer

Your code, your prompts and your keystrokes never leave. This page says what does, and how to hide part of it.

## What is sent

| From | Sent to your server |
| --- | --- |
| Code editor | Time, file path inside the project, project, branch, language, editor, machine name, cursor line and column, number of lines, lines changed |
| Browser extension | Time, the site you chose, the project on a code hosting site, the kind of work, the browser, machine name |
| Linked agents | What the agent exports itself: sessions, tokens, models, durations and costs, depending on the agent |

## What is never sent

- Your code, your prompts or your keystrokes.
- The full address or the title of a web page.
- Anything about a site you didn't choose.

An agent you link sends its own data. We set it up without its prompts and code, but check its own documentation too.

## Hide names

In Settings, "Privacy", you can hide files, folders, branches and projects. You can also list folders to leave out completely.

Hiding happens **on your computer, before sending**. The server never sees the real name. For a hidden file, only its extension remains, so the language still counts.

## See it for yourself

Every extension shows its latest uploads, word for word. In VS Code and JetBrains, choose "Show recent uploads". In Neovim, type `:Tickwise log`. In the browser, open the extension's settings.

## If you host Tickwise for others

You are responsible for the data on your server. Working time linked to a person is personal data in many countries.

- Tell people what is collected, and why.
- Choose how long you keep it.
- Use https.
- Answer when someone asks to see or delete their data.

Measuring employees often has extra rules. This page isn't legal advice: ask a lawyer about your own case. The full text is in [PRIVACY.md](https://github.com/prince0xdev/tickwise/blob/main/PRIVACY.md).
