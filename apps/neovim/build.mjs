/** Creates dist/tickwise.nvim, a folder Neovim can load as it is. */
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { build } from 'esbuild';
import { writeNotices } from '../../tools/third-party.mjs';

process.chdir(import.meta.dirname);
const out = 'dist/tickwise.nvim';
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const name of ['lua', 'plugin', 'README.md', 'LICENSE']) cpSync(name, `${out}/${name}`, { recursive: true });
const { metafile } = await build({ entryPoints: ['src/main.ts'], outfile: `${out}/helper.mjs`, bundle: true, platform: 'node', format: 'esm', target: 'node20', logLevel: 'warning', metafile: true });
writeNotices(`${out}/THIRD_PARTY_NOTICES.txt`, [metafile]);
