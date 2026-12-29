/**
 * pnpm demo:vscode : construit l'extension et l'installe dans l'éditeur.
 * Un autre éditeur que VS Code : pnpm demo:vscode cursor
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const vsix = fileURLToPath(new URL('../apps/vscode/dist/tickwise.vsix', import.meta.url));
const english = !Intl.DateTimeFormat().resolvedOptions().locale.startsWith('fr');
const wanted = process.argv[2];
if (wanted && !/^[\w-]+$/.test(wanted)) { console.error(english ? 'Give the name of your editor’s command, for example "cursor".' : 'Donne le nom de la commande de ton éditeur, par exemple « cursor ».'); process.exit(1); }
// Sous Windows, « code » et « pnpm » sont des fichiers .cmd : il faut passer par le terminal.
const run = (command, options) => spawnSync(command, { shell: true, cwd: root, ...options });

console.log(english ? 'Building the extension…' : 'Construction de l’extension…');
const built = run('pnpm package:vscode', { encoding: 'utf8' });
if (built.status !== 0) { console.error(built.stdout, built.stderr); process.exit(1); }

const editor = (wanted ? [wanted] : ['code', 'code-insiders', 'codium', 'cursor', 'windsurf']).find((name) => run(`${name} --version`, { stdio: 'ignore' }).status === 0);
const installed = editor && run(`${editor} --install-extension "${vsix}" --force`, { stdio: 'inherit' }).status === 0;
if (english) console.log(`${installed ? `
The extension is installed (${editor}).` : `
It couldn't be installed automatically${wanted ? `: the command "${wanted}" failed` : ', because no "code" command answers'}. By hand:
  1. In VS Code: Ctrl+Shift+P (Cmd+Shift+P on Mac), then "Extensions: Install from VSIX…"
  2. Choose this file: ${vsix}`}

Next:
  1. Keep "pnpm demo" running in another terminal
  2. In VS Code: Ctrl+Shift+P, then "Developer: Reload Window" if the extension was already there
  3. Ctrl+Shift+P, then "Tickwise: Try the demo"
  4. Click the Tickwise icon in the left bar
`);
else {
console.log(installed ? `
L'extension est installée (${editor}).` : `
Je n'ai pas pu l'installer tout seul${wanted ? ` : la commande « ${wanted} » a échoué` : ', car aucune commande « code » ne répond'}. À la main :
  1. Dans VS Code : Ctrl+Maj+P (Cmd+Maj+P sur Mac), puis « Extensions: Install from VSIX… »
  2. Choisis ce fichier : ${vsix}`);
console.log(`
Ensuite :
  1. Garde « pnpm demo » lancé dans un autre terminal
  2. Dans VS Code : Ctrl+Maj+P, puis « Developer: Reload Window » si l'extension était déjà là
  3. Ctrl+Maj+P, puis « Tickwise : Essayer la démo »
  4. Clique sur l'icône Tickwise dans la barre de gauche
`);
}
