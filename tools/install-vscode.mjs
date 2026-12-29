/**
 * pnpm demo:vscode : construit l'extension et l'installe dans l'éditeur.
 * Un autre éditeur que VS Code : pnpm demo:vscode cursor
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const vsix = fileURLToPath(new URL('../apps/vscode/dist/tickwise.vsix', import.meta.url));
const wanted = process.argv[2];
if (wanted && !/^[\w-]+$/.test(wanted)) { console.error('Donne le nom de la commande de ton éditeur, par exemple « cursor ».'); process.exit(1); }
// Sous Windows, « code » et « pnpm » sont des fichiers .cmd : il faut passer par le terminal.
const run = (command, options) => spawnSync(command, { shell: true, cwd: root, ...options });

console.log('Construction de l’extension…');
const built = run('pnpm package:vscode', { encoding: 'utf8' });
if (built.status !== 0) { console.error(built.stdout, built.stderr); process.exit(1); }

const editor = (wanted ? [wanted] : ['code', 'code-insiders', 'codium', 'cursor', 'windsurf']).find((name) => run(`${name} --version`, { stdio: 'ignore' }).status === 0);
const installed = editor && run(`${editor} --install-extension "${vsix}" --force`, { stdio: 'inherit' }).status === 0;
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
