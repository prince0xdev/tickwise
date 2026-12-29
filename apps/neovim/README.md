# Tickwise for Neovim

Tickwise measures your coding time and shows it next to your AI agents' time. The plugin works with Neovim 0.9 or later and speaks English and French, following your system.

It needs [Node.js](https://nodejs.org) 20 or later: a small program sends your activity, with the same rules as the VS Code extension.

## Get started

In the project's folder, `pnpm demo:neovim` builds the plugin and shows how to load it. Then, in Neovim:

1. Run `:Tickwise connect` and enter your server's address.
2. Check the code in your browser, then approve.

| Command | What it does |
| --- | --- |
| `:Tickwise` | Your day: time, agents, projects, languages and goals |
| `:Tickwise connect` | Signs in through your browser. `:Tickwise cancel` gives up |
| `:Tickwise key` | Signs in with an API key, typed out of sight |
| `:Tickwise demo` | Uses the test server started by `pnpm demo` |
| `:Tickwise pause`, `:Tickwise resume` | Stops and starts measuring, in every Neovim on this computer |
| `:Tickwise log` | Exactly what was sent |
| `:Tickwise status`, `:Tickwise refresh` | The state in one line, and sending right now |
| `:Tickwise open` | Opens the website |
| `:Tickwise disconnect` | Signs out and erases the key |

Today's time in your status line:

```lua
vim.o.statusline = "%f %m%= Tickwise %{v:lua.require'tickwise'.status()} "
```

In lualine, add `require('tickwise').status` to a section.

## Options

Nothing is required. These are the choices, with their usual values:

```lua
require('tickwise').setup({
  node = 'node',  -- the program, if Node.js is not in your PATH
  exclude = {},   -- JavaScript regular expressions tested on full paths, for example { '/clients/' }
  machine = nil,  -- the name shown for this computer
})
```

If an exclusion can't be read, nothing is sent until you fix it.

## What leaves your computer

Durations, file names relative to the project, the project, branch, language, machine, cursor position and line counts. Never your code, prompts or keystrokes. Inside Neovim, each character you type is replaced with an "x" before it is counted, and the count goes no further than your computer.

Your masking settings are applied here, before sending. Without a network, everything is kept on disk and sent later.

Your key stays in Neovim's state folder (`:echo stdpath('state')`), in a file only you can read. It is never written in your configuration, which many people publish.

## Good to know

- A paste, a formatter or a plugin counts as "unknown" lines, never as yours or as AI.
- When another program changes a file and Neovim reloads it, those lines are not counted.
- Terminals, help pages and remote files are not measured.

---

# Tickwise pour Neovim

Tickwise mesure ton temps de code et le montre à côté de celui de tes agents IA. Le plugin marche avec Neovim 0.9 ou plus récent, en français et en anglais selon ton système.

Il lui faut [Node.js](https://nodejs.org) 20 ou plus récent : un petit programme envoie ton activité, avec les mêmes règles que l'extension VS Code.

## Commencer

Dans le dossier du projet, `pnpm demo:neovim` construit le plugin et montre comment le charger. Ensuite, dans Neovim :

1. Lance `:Tickwise connect` et donne l'adresse de ton serveur.
2. Vérifie le code dans ton navigateur, puis approuve.

`:Tickwise` montre ta journée, `:Tickwise log` tout ce qui est parti, `:Tickwise pause` arrête la mesure et `:Tickwise disconnect` efface la clé. Le tableau plus haut donne les autres commandes, la ligne d'état et les options.

## Ce qui part de ton poste

Des durées, des noms de fichiers relatifs au projet, le projet, la branche, le langage, la machine, la position du curseur et des nombres de lignes. Jamais ton code, tes prompts ou tes frappes. Dans Neovim, chaque caractère tapé est remplacé par un « x » avant d'être compté.

Le masquage se fait ici, avant l'envoi. Sans réseau, tout est gardé sur le disque et part plus tard. Ta clé reste dans le dossier d'état de Neovim, dans un fichier lisible par toi seul, jamais dans ta configuration.
