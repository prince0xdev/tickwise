/** pnpm build:jetbrains: builds the widget page, then the plugin. pnpm demo:jetbrains also explains how to install it. */
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { done, fail, guide, hello, painter, working } from './terminal.mjs';

const at = (path) => fileURLToPath(new URL(`../apps/${path}`, import.meta.url));
const guided = process.argv.includes('--guide');
if (guided) await hello('Plugin for JetBrains IDEs.');
if (spawnSync('java', ['-version'], { shell: true, stdio: 'ignore' }).status !== 0) fail('Java 21 is needed to build the plugin: https://adoptium.net');
working('Building the plugin… The first time, it downloads a JetBrains IDE (about 1 GB).');
if (spawnSync(process.execPath, ['build.mjs', '--production'], { cwd: at('vscode'), stdio: 'inherit' }).status !== 0) fail('The widget page could not be built.');
// On Windows, gradlew is a .bat file: it needs the shell.
const gradle = process.platform === 'win32' ? '.\\gradlew.bat' : './gradlew';
if (spawnSync(`${gradle} buildPlugin --console=plain`, { cwd: at('jetbrains'), stdio: 'inherit', shell: true }).status !== 0) fail('The plugin could not be built.');
const folder = at('jetbrains/build/distributions'), zip = readdirSync(folder).find((name) => name.endsWith('.zip'));
if (!zip) fail('The plugin was not created.');
const file = join(folder, zip), paint = painter();
if (!guided) console.log(file);
else {
  done('Built');
  console.log(guide(paint, 'IntelliJ IDEA, PhpStorm, WebStorm, PyCharm… (2024.3 or later)', [
    'Open Settings, then Plugins',
    'Click the gear, then "Install Plugin from Disk…"',
    `Choose this file: ${paint.link(file)}`,
    `Keep ${paint.orange('pnpm demo')} running in another terminal`,
    'In the Tools menu, open Tickwise, then "Try the demo"',
  ]));
}
