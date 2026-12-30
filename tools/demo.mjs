/**
 * pnpm demo: starts the test server and the website together.
 * If the data/ folder exists (the "demo" branch), it provides the sample data.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { demoGuide } from './demo-guide.mjs';
import { ACCOUNT, createMockApi, DEFAULT_KEY } from './mock-api.mjs';
import { fail, hello, painter, working } from './terminal.mjs';

const folder = fileURLToPath(new URL('../data', import.meta.url));
const data = existsSync(folder) ? folder : null;
const sitePort = process.env.SITE_PORT ?? '3000';
const siteUrl = `http://localhost:${sitePort}`;
const api = createMockApi({ data, siteUrl });
const apiPort = Number(process.env.API_PORT ?? 8000);
const url = await api.listen(apiPort).catch((error) => fail(error.code === 'EADDRINUSE' ? `Port ${apiPort} is already in use. Choose another one with API_PORT.` : error.message));

await hello('Your coding time, your agents, your server.');
working('Starting the website…\n');
// Next.js starts without going through pnpm, so that stopping reaches all its processes.
const web = new URL('../apps/web/', import.meta.url);
const site = spawn(process.execPath, [fileURLToPath(new URL('node_modules/next/dist/bin/next', web)), 'dev', '--port', sitePort], {
  cwd: fileURLToPath(web), stdio: 'inherit', env: { ...process.env, TICKWISE_API_URL: url, TICKWISE_DEMO_ACCOUNT: `${ACCOUNT.email}:${ACCOUNT.password}` },
});
const stop = () => { site.kill('SIGTERM'); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
site.on('exit', (code) => { api.close(); process.exitCode = code ?? 0; });

// The guide comes last, once the website is ready, so it stays in view.
while (site.exitCode === null && !(await fetch(`${siteUrl}/connexion`).then((response) => response.ok, () => false))) await new Promise((resolve) => setTimeout(resolve, 400));
if (site.exitCode === null) console.log(demoGuide({ siteUrl, apiUrl: url, account: ACCOUNT, key: DEFAULT_KEY, data }, painter()));
