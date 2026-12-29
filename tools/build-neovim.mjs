/** pnpm build:neovim: builds the Neovim plugin. pnpm demo:neovim also explains how to load it. */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const english = !Intl.DateTimeFormat().resolvedOptions().locale.startsWith('fr');
const at = (path) => fileURLToPath(new URL(`../apps/neovim/${path}`, import.meta.url));
if (spawnSync(process.execPath, ['build.mjs'], { cwd: at('.'), stdio: 'inherit' }).status !== 0) process.exit(1);
const folder = at('dist/tickwise.nvim').replaceAll('\\', '/'); // Neovim reads this form on Windows too.
if (!process.argv.includes('--guide')) console.log(folder);
else console.log(english ? `
To try it without changing anything (Neovim 0.9 or later):
  1. Keep "pnpm demo" running in another terminal
  2. Open a file of any project:
     nvim --cmd "set rtp^=${folder.replaceAll(' ', '\\ ')}" README.md
  3. Type :Tickwise demo, then :Tickwise

To keep it, with lazy.nvim:   { dir = "${folder}", lazy = false }
Without a plugin manager, in init.lua:   vim.opt.rtp:prepend("${folder}")

After an update, run this command again and restart Neovim.
` : `
Pour l'essayer sans rien changer (Neovim 0.9 ou plus récent) :
  1. Garde « pnpm demo » lancé dans un autre terminal
  2. Ouvre un fichier de n'importe quel projet :
     nvim --cmd "set rtp^=${folder.replaceAll(' ', '\\ ')}" README.md
  3. Tape :Tickwise demo, puis :Tickwise

Pour le garder, avec lazy.nvim :   { dir = "${folder}", lazy = false }
Sans gestionnaire de plugins, dans init.lua :   vim.opt.rtp:prepend("${folder}")

Après une mise à jour, relance cette commande et redémarre Neovim.
`);
