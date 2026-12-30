/** pnpm build:neovim: builds the Neovim plugin. pnpm demo:neovim also explains how to load it. */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { done, fail, guide, hello, painter } from './terminal.mjs';

const at = (path) => fileURLToPath(new URL(`../apps/neovim/${path}`, import.meta.url));
const guided = process.argv.includes('--guide');
if (guided) await hello('Plugin for Neovim 0.9 or later.');
if (spawnSync(process.execPath, ['build.mjs'], { cwd: at('.'), stdio: 'inherit' }).status !== 0) fail('The plugin could not be built.');
const folder = at('dist/tickwise.nvim').replaceAll('\\', '/'); // Neovim reads this form on Windows too.
if (!guided) console.log(folder);
else {
  const paint = painter();
  done('Built');
  console.log(guide(paint, 'Try it without changing anything', [
    `Keep ${paint.orange('pnpm demo')} running in another terminal`,
    `Open a file of any project:\n        ${paint.link(`nvim --cmd "set rtp^=${folder.replaceAll(' ', '\\ ')}" README.md`)}`,
    `Type ${paint.orange(':Tickwise demo')}, then ${paint.orange(':Tickwise')}`,
  ]));
  console.log([paint.section('Keep it'), paint.row('lazy.nvim', `{ dir = "${folder}", lazy = false }`), paint.row('init.lua', `vim.opt.rtp:prepend("${folder}")`), paint.note('After an update, run this command again and restart Neovim.'), ''].join('\n'));
}
