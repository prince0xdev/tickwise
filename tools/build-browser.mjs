/** pnpm demo:browser: builds the browser extension and explains how to load it. */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { done, fail, guide, hello, painter, working } from './terminal.mjs';

const folder = fileURLToPath(new URL('../apps/browser', import.meta.url));
const at = (name) => fileURLToPath(new URL(`../apps/browser/dist/${name}`, import.meta.url));
await hello('Extension for Chrome, Edge, Brave, Opera and Firefox.');
working('Building the extension…');
if (spawnSync(process.execPath, ['build.mjs', '--production'], { cwd: folder, stdio: 'inherit' }).status !== 0) fail('The extension could not be built.');
done('Built');
const paint = painter();
console.log(guide(paint, 'Chrome, Edge, Brave or Opera', [
  `Open ${paint.link('chrome://extensions')}`,
  'Turn on "Developer mode"',
  `Click "Load unpacked" and choose this folder:\n        ${paint.link(at('chrome'))}`,
  `Keep ${paint.orange('pnpm demo')} running in another terminal`,
  'On the page that opens, click "Try the demo", then add a site',
]));
console.log(guide(paint, 'Firefox (not tried yet)', [
  `Open ${paint.link('about:debugging')}, then "This Firefox"`,
  `Click "Load Temporary Add-on" and choose this file:\n        ${paint.link(at('firefox/manifest.json'))}`,
], ['After an update, run this command again, then click the reload arrow on the extensions page.']));
