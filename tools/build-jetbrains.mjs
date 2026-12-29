/** pnpm build:jetbrains : construit la page des widgets, puis le plugin. pnpm demo:jetbrains dit en plus comment l'installer. */
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const english = !Intl.DateTimeFormat().resolvedOptions().locale.startsWith('fr');
const at = (path) => fileURLToPath(new URL(`../apps/${path}`, import.meta.url));
const fail = (text) => { console.error(text); process.exit(1); };
if (spawnSync('java', ['-version'], { shell: true, stdio: 'ignore' }).status !== 0) fail(english ? 'Java 21 is needed to build the plugin: https://adoptium.net' : 'Il faut Java 21 pour construire le plugin : https://adoptium.net');
console.log(english ? 'Building the plugin… The first time, it downloads a JetBrains IDE (about 1 GB).' : 'Construction du plugin… La première fois, un IDE JetBrains est téléchargé (environ 1 Go).');
if (spawnSync(process.execPath, ['build.mjs', '--production'], { cwd: at('vscode'), stdio: 'inherit' }).status !== 0) process.exit(1);
// Sous Windows, gradlew est un fichier .bat : il faut passer par le terminal.
const gradle = process.platform === 'win32' ? '.\\gradlew.bat' : './gradlew';
if (spawnSync(`${gradle} buildPlugin --console=plain`, { cwd: at('jetbrains'), stdio: 'inherit', shell: true }).status !== 0) process.exit(1);
const folder = at('jetbrains/build/distributions'), zip = readdirSync(folder).find((name) => name.endsWith('.zip'));
if (!zip) fail(english ? 'The plugin was not created.' : 'Le plugin n’a pas été créé.');
console.log(process.argv.includes('--guide') ? english ? `
In IntelliJ IDEA, PhpStorm, WebStorm, PyCharm… (2024.3 or later):
  1. Open Settings, then Plugins
  2. Click the gear, then "Install Plugin from Disk…"
  3. Choose this file: ${folder}/${zip}
  4. Keep "pnpm demo" running in another terminal
  5. In the Tools menu, open Tickwise, then "Try the demo"
` : `
Dans IntelliJ IDEA, PhpStorm, WebStorm, PyCharm… (2024.3 ou plus récent) :
  1. Ouvre les réglages (Settings), puis Plugins
  2. Clique sur la roue dentée, puis « Install Plugin from Disk… »
  3. Choisis ce fichier : ${folder}/${zip}
  4. Garde « pnpm demo » lancé dans un autre terminal
  5. Dans le menu Tools, ouvre Tickwise, puis « Essayer la démo »
` : `${folder}/${zip}`);
