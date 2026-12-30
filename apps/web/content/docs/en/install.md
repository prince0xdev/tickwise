# Try it with sample data

You can see all of Tickwise on your own computer, with two months of example activity. No account to create, and nothing leaves your machine.

## With Node.js

You need [Node.js 22](https://nodejs.org) or later and [pnpm 10](https://pnpm.io/installation).

```bash
git clone -b demo https://github.com/prince0xdev/tickwise.git
cd tickwise
pnpm install
pnpm demo
```

The terminal shows the address, the account and the next steps. Open `http://localhost:3000/sign-in` and click "Enter with the demo account".

The `demo` branch holds a `data/` folder: plain JSON files. Change a line, restart, and the charts follow.

On the `main` and `demo` branches, `pnpm demo` first brings the latest version. It never overwrites your files: if one is in the way, it says what to do. `TICKWISE_NO_UPDATE=1` turns this off.

## With Docker

There is nothing else to install:

```bash
git clone -b demo https://github.com/prince0xdev/tickwise.git
cd tickwise
docker compose -f compose.demo.yaml up --build
```

Then open `http://localhost:3000` and sign in with the account shown there.

> This starts a test server that forgets everything when it stops. It is for trying Tickwise, never for real data. To keep yours, [host it yourself](/docs/self-hosting).

## Add an extension

Download the file for your tool from the [versions page](https://github.com/prince0xdev/tickwise/releases). You don't need to build anything.

| Tool | Its name contains | How to install it |
| --- | --- | --- |
| VS Code, Cursor, Windsurf | `vscode` | Extensions panel, "…" menu, "Install from VSIX…" |
| JetBrains IDEs, 2024.3 or later | `jetbrains` | Settings, Plugins, gear, "Install Plugin from Disk…". Don't unzip it |
| Chrome, Edge, Brave, Opera | `chrome` | Unzip it. In `chrome://extensions`, turn on "Developer mode", then "Load unpacked" |
| Neovim 0.9 or later, with Node.js 20 | `neovim` | Unzip it, then add the `tickwise.nvim` folder to your runtime path |

Keep the demo running, then choose "Try the demo" in the extension.

## Build an extension yourself

To try the latest code, open a second terminal in the same folder. Each command builds the extension and tells you what to do next.

| Tool | Command | Also needed |
| --- | --- | --- |
| VS Code | `pnpm demo:vscode` | Nothing |
| JetBrains IDEs | `pnpm demo:jetbrains` | Java 21 |
| Neovim | `pnpm demo:neovim` | Neovim 0.9 or later |
| Browser | `pnpm demo:browser` | Chrome, Edge, Brave or Opera |

For another editor based on VS Code, add its command name: `pnpm demo:vscode cursor`.

## If it doesn't start

- **The port is taken.** Stop the other program that uses port 3000 or 8000. Or choose others with the variables `SITE_PORT` and `API_PORT`.
- **Signing in fails.** Only the demo account works here: `demo@tickwise.test`, with the password `tickwise`.
- **Something else?** [Open an issue](https://github.com/prince0xdev/tickwise/issues) with what the terminal shows.
