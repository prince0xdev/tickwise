/**
 * pnpm demo : lance le serveur de test et le site ensemble.
 * Si le dossier data/ existe (branche « demo »), il sert de données de base.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { demoGuide } from './demo-guide.mjs';
import { ACCOUNT, createMockApi, DEFAULT_KEY, systemLocale } from './mock-api.mjs';

const language = systemLocale();
const folder = fileURLToPath(new URL('../data', import.meta.url));
const data = existsSync(folder) ? folder : null;
const sitePort = process.env.SITE_PORT ?? '3000';
const siteUrl = `http://localhost:${sitePort}`;
const api = createMockApi({ data, siteUrl });
const apiPort = Number(process.env.API_PORT ?? 8000);
let url;
try { url = await api.listen(apiPort); } catch (error) {
  console.error(error.code !== 'EADDRINUSE' ? error.message : language === 'en' ? `Port ${apiPort} is already in use. Choose another one with API_PORT.` : `Le port ${apiPort} est déjà pris. Choisis-en un autre avec API_PORT.`);
  process.exit(1);
}
// Next.js est lancé sans passer par pnpm : l'arrêt atteint ainsi tous ses processus.
const web = new URL('../apps/web/', import.meta.url);
const site = spawn(process.execPath, [fileURLToPath(new URL('node_modules/next/dist/bin/next', web)), 'dev', '--port', sitePort], {
  cwd: fileURLToPath(web), stdio: 'inherit', env: { ...process.env, TICKWISE_API_URL: url, TICKWISE_DEMO_ACCOUNT: `${ACCOUNT.email}:${ACCOUNT.password}` },
});
const stop = () => { site.kill('SIGTERM'); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
site.on('exit', (code) => { api.close(); process.exitCode = code ?? 0; });

// Le guide s'affiche en dernier, une fois le site prêt : il reste ainsi sous les yeux.
while (site.exitCode === null && !(await fetch(`${siteUrl}/connexion`).then((response) => response.ok, () => false))) await new Promise((resolve) => setTimeout(resolve, 400));
if (site.exitCode === null) console.log(demoGuide({ language, siteUrl, apiUrl: url, account: ACCOUNT, key: DEFAULT_KEY, data }));
