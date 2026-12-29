/** pnpm demo:browser : construit l'extension de navigateur et dit comment la charger. */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const english = !Intl.DateTimeFormat().resolvedOptions().locale.startsWith('fr');
const folder = fileURLToPath(new URL('../apps/browser', import.meta.url));
const at = (name) => fileURLToPath(new URL(`../apps/browser/dist/${name}`, import.meta.url));
console.log(english ? 'Building the browser extension…' : 'Construction de l’extension de navigateur…');
if (spawnSync(process.execPath, ['build.mjs', '--production'], { cwd: folder, stdio: 'inherit' }).status !== 0) process.exit(1);
console.log(english ? `
In Chrome, Edge, Brave or Opera:
  1. Open chrome://extensions
  2. Turn on "Developer mode"
  3. Click "Load unpacked" and choose this folder:
     ${at('chrome')}
  4. Keep "pnpm demo" running in another terminal
  5. On the page that opens, click "Try the demo", then add a site

In Firefox (not tried yet): about:debugging, "This Firefox", "Load Temporary Add-on", then
     ${at('firefox/manifest.json')}

After an update, run this command again, then click the reload arrow in chrome://extensions.
` : `
Dans Chrome, Edge, Brave ou Opera :
  1. Ouvre chrome://extensions
  2. Active « Mode développeur »
  3. Clique sur « Charger l'extension non empaquetée » et choisis ce dossier :
     ${at('chrome')}
  4. Garde « pnpm demo » lancé dans un autre terminal
  5. Sur la page qui s'ouvre, clique sur « Essayer la démo », puis ajoute un site

Dans Firefox (pas encore essayé) : about:debugging, « Ce Firefox », « Charger un module temporaire », puis
     ${at('firefox/manifest.json')}

Après une mise à jour, relance cette commande, puis clique sur la flèche de rechargement dans chrome://extensions.
`);
