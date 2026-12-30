# Extensions

An extension notices when you work and sends it to your server. All of them follow the same rules for time and for privacy.

## Sign in

It works the same way everywhere:

1. Run the "Sign in" command of your tool.
2. Enter your server's address. It is the address of the API, not always the one of the website.
3. Check the code in your browser, then approve.

You can also paste a key, created on the website in Settings, "Keys and machines". Choose "An editor or a terminal" so it has the right permissions.

## VS Code

Today's time sits in the status bar. Six widgets show the rest, in your theme's colours.

![Tickwise in VS Code: the side panel and the full view](/images/vscode-en.webp)

| Command | What it does |
| --- | --- |
| Tickwise: Sign in | Connects this editor to your server |
| Tickwise: Open the full view | Shows the widgets in a large tab |
| Tickwise: Pause | Stops measuring until you resume |
| Tickwise: Link an agent | Measures [your AI agents](/docs/agents) |
| Tickwise: Show recent uploads | Shows exactly what was sent |
| Tickwise: Diagnostics | Helps you find what is wrong |

Build and test tasks count too, for as long as VS Code is in front of you and at most 15 minutes each. Put a task in the `build` or `test` group so Tickwise recognizes it.

## JetBrains IDEs

The plugin works in IntelliJ IDEA, PhpStorm, WebStorm, PyCharm and the others, from version 2024.3. Everything is in the Tools menu, under Tickwise.

![Tickwise in IntelliJ IDEA: the full view and the side panel](/images/jetbrains-en.webp)

Builds and tests started from the IDE count, with the same limits as in VS Code.

## Neovim

The plugin needs Neovim 0.9 or later, and Node.js 20 or later.

![Tickwise in Neovim: the day in a small window](/images/neovim-en.webp)

| Command | What it does |
| --- | --- |
| `:Tickwise` | Shows your day |
| `:Tickwise connect` | Signs in through your browser |
| `:Tickwise pause` | Stops measuring, in every Neovim on this computer |
| `:Tickwise log` | Shows exactly what was sent |

To show today's time in your status line:

```lua
vim.o.statusline = "%f %m%= Tickwise %{v:lua.require'tickwise'.status()} "
```

## Any other editor

If it has a WakaTime plugin, it can send to Tickwise. See [how to set it up](/docs/integrations).

## Browser

The browser extension measures only the sites you choose, one by one. It sends the site's name and the time and, on a code hosting site, the project's name. It never sends the full address, the title or the content of a page.

It works in Chrome, Edge, Brave and Opera. A Firefox build exists but hasn't been tried yet.

## Without a network

Your activity waits on your computer, then leaves when the network comes back. Each entry has its own number, so nothing counts twice.
