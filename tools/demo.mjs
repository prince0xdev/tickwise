/**
 * pnpm demo : lance le serveur de test et le site ensemble.
 * Si le dossier data/ existe (branche « demo »), il sert de données de base.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createMockApi } from './mock-api.mjs';

const folder = fileURLToPath(new URL('../data', import.meta.url));
const data = existsSync(folder) ? folder : null;
const sitePort = process.env.SITE_PORT ?? '3000';
const siteUrl = `http://localhost:${sitePort}`;
const api = createMockApi({ data, siteUrl });
let url;
try { url = await api.listen(Number(process.env.API_PORT ?? 8000)); } catch (error) {
  console.error(error.code === 'EADDRINUSE' ? 'Le port 8000 est déjà pris. Choisis-en un autre avec API_PORT.' : error.message);
  process.exit(1);
}
console.log(`
  Site      ${siteUrl}/connexion
  Compte    demo@tickwise.test / tickwise
  API       ${url}   (clé : tw_test_demo)
  Données   ${data ? 'dossier data/' : 'exemple intégré'}
`);
// Next.js est lancé sans passer par pnpm : l'arrêt atteint ainsi tous ses processus.
const web = new URL('../apps/web/', import.meta.url);
const site = spawn(process.execPath, [fileURLToPath(new URL('node_modules/next/dist/bin/next', web)), 'dev', '--port', sitePort], {
  cwd: fileURLToPath(web), stdio: 'inherit', env: { ...process.env, TICKWISE_API_URL: url },
});
const stop = () => { site.kill('SIGTERM'); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
site.on('exit', (code) => { api.close(); process.exitCode = code ?? 0; });
