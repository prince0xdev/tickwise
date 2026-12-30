/**
 * pnpm demo:vscode: builds the extension and installs it in the editor.
 * For an editor other than VS Code: pnpm demo:vscode cursor
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { done, fail, guide, hello, painter, working } from './terminal.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const vsix = fileURLToPath(new URL('../apps/vscode/dist/tickwise.vsix', import.meta.url));
const wanted = process.argv[2];
if (wanted && !/^[\w-]+$/.test(wanted)) fail('Give the name of your editor’s command, for example "cursor".');
// On Windows, "code" and "pnpm" are .cmd files: they need the shell.
const run = (command, options) => spawnSync(command, { shell: true, cwd: root, ...options });

await hello('Extension for VS Code, Cursor and Windsurf.');
working('Building the extension…');
const built = run('pnpm package:vscode', { encoding: 'utf8' });
if (built.status !== 0) { console.error(built.stdout, built.stderr); fail('The extension could not be built.'); }

const editor = (wanted ? [wanted] : ['code', 'code-insiders', 'codium', 'cursor', 'windsurf']).find((name) => run(`${name} --version`, { stdio: 'ignore' }).status === 0);
if (editor) working(`Installing it with "${editor}"…`);
const installed = editor && run(`${editor} --install-extension "${vsix}" --force`, { stdio: 'inherit' }).status === 0;
const paint = painter();
if (installed) done('Installed');
else {
  console.log(`\n  It couldn't be installed automatically: ${editor ? `"${editor}" refused it` : wanted ? `the command "${wanted}" failed` : 'no "code" command answers'}.\n`);
  console.log(guide(paint, 'Install it by hand', ['In VS Code: Ctrl+Shift+P (Cmd+Shift+P on Mac), then "Extensions: Install from VSIX…"', `Choose this file: ${paint.link(vsix)}`]));
}
console.log(guide(paint, 'Try it', [
  `Keep ${paint.orange('pnpm demo')} running in another terminal`,
  'In VS Code: Ctrl+Shift+P, then "Developer: Reload Window" if the extension was already there',
  'Ctrl+Shift+P, then "Tickwise: Try the demo"',
  'Click the Tickwise icon in the left bar',
]));
