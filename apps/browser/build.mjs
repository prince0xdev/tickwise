/** Construit dist/chrome (Chrome, Edge, Brave, Opera) et dist/firefox. */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import tailwind from '@tailwindcss/postcss';
import { build } from 'esbuild';
import postcss from 'postcss';
import { writeNotices } from '../../tools/third-party.mjs';

process.chdir(import.meta.dirname);
const production = process.argv.includes('--production');
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const styles = { name: 'tailwind', setup: ({ onLoad }) => onLoad({ filter: /style\.css$/ }, async ({ path }) => ({ contents: (await postcss([tailwind()]).process(readFileSync(path, 'utf8'), { from: path })).css, loader: 'css', resolveDir: 'src' })) };

/** Aucun accès par défaut : chaque site est demandé à la personne, un par un. */
const manifest = {
  manifest_version: 3, name: 'Tickwise', version, description: '__MSG_description__', default_locale: 'en',
  icons: { 16: 'icon-16.png', 32: 'icon-32.png', 48: 'icon-48.png', 128: 'icon-128.png' },
  action: { default_popup: 'popup.html', default_title: 'Tickwise', default_icon: { 16: 'icon-16.png', 32: 'icon-32.png' } },
  options_ui: { page: 'options.html', open_in_tab: true },
  permissions: ['activeTab', 'alarms', 'idle', 'storage'],
  optional_host_permissions: ['*://*/*'],
  content_security_policy: { extension_pages: "default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src http: https:; object-src 'none'" },
};
const targets = {
  chrome: { ...manifest, minimum_chrome_version: '120', background: { service_worker: 'background.js' } },
  firefox: {
    ...manifest, background: { scripts: ['background.js'] },
    browser_specific_settings: { gecko: { id: 'tickwise@tickwise.local', strict_min_version: '140.0', data_collection_permissions: { required: ['browsingActivity'] } } },
  },
};

rmSync('dist', { recursive: true, force: true });
for (const [name, content] of Object.entries(targets)) {
  const out = `dist/${name}`;
  mkdirSync(out, { recursive: true });
  cpSync('static', out, { recursive: true });
  cpSync('LICENSE', `${out}/LICENSE`);
  writeFileSync(`${out}/manifest.json`, `${JSON.stringify(content, null, 2)}\n`);
  const { metafile } = await build({
    entryPoints: ['src/background.ts', 'src/popup.tsx', 'src/options.tsx', 'src/style.css'], outdir: out, bundle: true, format: 'iife', jsx: 'automatic', target: name === 'chrome' ? 'chrome120' : 'firefox140',
    minify: production, sourcemap: production ? false : 'linked', logLevel: 'warning', loader: { '.woff2': 'file' }, assetNames: '[name]', plugins: [styles], legalComments: 'linked', metafile: true, define: { 'process.env.NODE_ENV': production ? '"production"' : '"development"' },
  });
  // Le CSS passe par Tailwind avant esbuild, qui ne voit donc pas ces deux paquets.
  writeNotices(`${out}/THIRD_PARTY_NOTICES.txt`, [metafile], { 'Schibsted Grotesk (font)': '../web/app/fonts/schibsted-grotesk-OFL.txt', 'Commit Mono (font)': '../web/app/fonts/commit-mono-OFL.txt' }, ['node_modules/tailwindcss', 'node_modules/@heroui/styles']);
}
