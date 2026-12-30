/**
 * pnpm load:server [address]   measures a Tickwise server under load, against the targets of the roadmap
 *
 * It creates its own accounts with 30 days of activity, uses only them, then deletes them.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { isNear } from './check-server.mjs';
import { fail, hello, painter } from './terminal.mjs';

const DAY = 86_400;
const pause = (milliseconds) => new Promise((resolve) => { setTimeout(resolve, milliseconds); });

/** The value that 95% of the measures don't exceed. */
export function p95(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(sorted.length * 0.95) - 1)];
}

/** Runs every task, a few at a time. */
async function together(tasks, count) {
  const left = [...tasks];
  await Promise.all(Array.from({ length: count }, async () => { while (left.length) await left.shift()(); }));
}

/**
 * Returns the milliseconds of each answer, by subject, and how long the calculated time took to follow.
 * A limit reached (429) is waited for and never measured.
 */
export async function loadServer(address, { people = 5, clients = 10, batches = 40, reads = 20, beatsPerDay = 200, patience = 60, now = () => Date.now() } = {}) {
  const base = `${address.replace(/\/+$/, '')}/api/v1`, run = randomBytes(5).toString('hex'), times = { batch: [], dashboard: [] }, accounts = [];
  async function call(method, path, { token, body, measure } = {}) {
    for (;;) {
      const start = performance.now();
      const response = await fetch(`${base}${path}`, {
        method, signal: AbortSignal.timeout(30_000), body: body && JSON.stringify(body),
        headers: { Accept: 'application/json', ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
      });
      const text = await response.text(), took = performance.now() - start;
      if (response.status === 429) { await pause((Number(response.headers.get('retry-after')) || 1) * 1000); continue; }
      if (!response.ok) throw new Error(`${method} ${path.split('?')[0]} answered ${response.status}: ${text.slice(0, 200)}`);
      if (measure) times[measure].push(took);
      return text ? JSON.parse(text) : null;
    }
  }
  const today = Math.floor(now() / 1000), day = (offset) => new Date((today - offset * DAY) * 1000).toISOString().slice(0, 10);
  const between = (first, last) => new URLSearchParams({ from: day(first), to: day(last) });
  const beat = (time, index) => ({
    id: randomUUID(), entity: `src/file-${index % 60}.ts`, type: 'file', time, project: `load-${index % 6}`, branch: `branch-${index % 4}`,
    language: ['TypeScript', 'PHP', 'CSS'][index % 3], editor: 'VS Code', machine: 'load', category: 'coding', is_write: index % 2 === 0,
  });
  const send = (token, heartbeats, measure) => call('POST', '/heartbeats/batch', { token, body: { heartbeats }, measure });

  try {
    for (let index = 0; index < people; index += 1) {
      const name = `load-${index}-${run}`;
      accounts.push((await call('POST', '/auth/register', { body: { email: `tickwise-${name}@example.com`, username: name, password: randomBytes(12).toString('base64url') } })).access_token);
    }
    // 30 days of work, one heartbeat every two minutes.
    const past = Array.from({ length: 29 * beatsPerDay }, (_, index) => beat(today - (29 - Math.floor(index / beatsPerDay)) * DAY - (index % beatsPerDay) * 120, index));
    await together(accounts.flatMap((token) => Array.from({ length: Math.ceil(past.length / 100) }, (_, index) => () => send(token, past.slice(index * 100, index * 100 + 100).map((item) => ({ ...item, id: randomUUID() }))))), clients);

    await together(Array.from({ length: batches * people }, (_, index) => () => send(accounts[index % people], Array.from({ length: 25 }, (_, step) => beat(today - DAY - index * 60 - step * 2, index + step)), 'batch')), clients);

    // Now that nothing else arrives: how long until a new heartbeat shows.
    const seconds = async () => (await call('GET', `/stats/summary?${between(-2, -2)}`, { token: accounts[0] })).totals.human_seconds;
    // Noon in two days, a day nothing else fills.
    const soon = Math.floor(today / DAY) * DAY + 2.5 * DAY;
    const before = await seconds(), start = performance.now();
    await send(accounts[0], [beat(soon, 0), beat(soon + 60, 0)]);
    let freshness = null;
    while (freshness === null && performance.now() - start < patience * 1000) { if (await seconds() > before) freshness = performance.now() - start; else await pause(100); }

    // What the website asks to show 30 days.
    const period = between(29, 0);
    const screens = ['/stats/today', `/stats/summary?${period}&compare=true`, `/stats/timeline?${period}&interval=day`, `/stats/breakdown?${period}&by=project`, `/stats/breakdown?${period}&by=language`, '/projects'];
    await together(Array.from({ length: reads * people }, (_, index) => screens.map((path) => () => call('GET', path, { token: accounts[index % people], measure: 'dashboard' }))).flat(), clients);
    return { batch: times.batch, dashboard: times.dashboard, freshness };
  } finally {
    for (const token of accounts) await call('DELETE', '/me', { token }).catch(() => {});
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const given = process.argv.slice(2), address = given.find((word) => !word.startsWith('-')) ?? 'http://localhost:8000';
  if (!URL.canParse(address)) fail(`"${address}" isn't an address. For example: pnpm load:server http://localhost:8000`);
  if (!isNear(address) && !given.includes('--remote')) fail(`${new URL(address).host} isn't on this computer. This sends it a lot of requests. If this server is yours, add --remote.`);
  await hello('Measures a server under load, against the targets of the roadmap.');
  const paint = painter();
  let result;
  try { result = await loadServer(address); } catch (error) { fail(error.message); }
  const line = (label, value, target, unit) => console.log(`     ${value !== null && value <= target ? paint.blue('✓') : paint.orange('✗')}  ${label.padEnd(34)} ${value === null ? 'never' : `${Math.round(value)} ${unit}`}   ${paint.dim(`target ${target} ${unit}`)}`);
  console.log(paint.section('Result'));
  line(`Batch of 25 heartbeats, 95% of ${result.batch.length}`, p95(result.batch), 200, 'ms');
  line(`Dashboard, 95% of ${result.dashboard.length} answers`, p95(result.dashboard), 500, 'ms');
  line('New time shown after', result.freshness === null ? null : result.freshness / 1000, 60, 's');
  console.log(`\n${paint.note('Ten clients at once, five accounts with 30 days of activity each. The figures depend on the computer.')}\n`);
}
