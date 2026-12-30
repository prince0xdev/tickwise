/**
 * pnpm check:server [address]   checks a Tickwise server against the contract, for the routes of v0.1
 *
 * It creates two accounts of its own, uses only them, then deletes them. It never touches another account.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { fileURLToPath } from 'node:url';
import { gaps, readContract, resolved } from './contract.mjs';
import { fail, hello, painter } from './terminal.mjs';

const VERSION = 'v0.1', V1 = '/api/v1', WAKATIME = '/api/wakatime/v1/users/current';
const METHODS = ['get', 'post', 'put', 'patch', 'delete'];
const pause = (seconds) => new Promise((resolve) => { setTimeout(resolve, seconds * 1000); });

/** The route answers as if it didn't exist: probably not written yet. */
class Missing extends Error {}
/** An earlier check had to give something, and didn't. */
class Waiting extends Error {}
const must = (condition, message) => { if (!condition) throw new Error(message); };
const same = (value, expected, what) => must(Object.is(value, expected), `${what} is ${JSON.stringify(value)}, expected ${JSON.stringify(expected)}`);

export const routesOf = (contract, version = VERSION) => Object.entries(contract.paths).flatMap(([path, methods]) => Object.entries(methods)
  .filter(([method, route]) => METHODS.includes(method) && route['x-tickwise-version'] === version).map(([method]) => `${method.toUpperCase()} ${path}`));

/** Only this computer or a private network, unless the person says otherwise. */
export function isNear(address) {
  const host = new URL(address).hostname.replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host === '::1') return true;
  return isIP(host) === 4 && /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);
}

/**
 * Runs every check. `patience`: how long, in seconds, the statistics may take to follow a change.
 * Returns the checks with their result, and the state of each route: done, wrong, missing, refusals or untested.
 */
export async function checkServer(address, { patience = 10, onResult = () => {}, now = () => Date.now() } = {}) {
  const base = address.replace(/\/+$/, ''), contract = readContract();
  const routes = new Map(routesOf(contract).map((route) => [route, 'untested']));
  const results = [], people = {};
  let group = '';

  /** One request. Checks that the contract allows its status, its type and its shape. */
  async function call(method, template, expected, { params = {}, query, body, as, headers = {} } = {}) {
    const route = `${method} ${template}`, spec = contract.paths[template]?.[method.toLowerCase()];
    if (!spec) throw new Error(`${route} isn't in the contract`);
    const mark = (state) => { const rank = ['untested', 'refusals', 'done', 'missing', 'wrong']; if (routes.has(route) && rank.indexOf(state) > rank.indexOf(routes.get(route))) routes.set(route, state); };
    const wrong = (message) => { mark('wrong'); throw new Error(`${route}: ${message}`); };
    const path = template.replace(/\{(\w+)\}/g, (_, name) => encodeURIComponent(params[name])), url = `${base}${path}${query ? `?${new URLSearchParams(query)}` : ''}`;
    const send = () => fetch(url, {
      method, redirect: 'manual', signal: AbortSignal.timeout(15_000),
      headers: { Accept: 'application/json', 'Accept-Language': 'en', ...(body !== undefined && { 'Content-Type': 'application/json' }), ...as, ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    let response;
    for (let tries = 0; tries < 3; tries += 1) {
      try { response = await send(); } catch (error) { wrong(error.name === 'TimeoutError' ? 'no answer after 15 seconds' : `no answer (${error.cause?.code ?? error.message})`); }
      if (response.status !== 429 || [expected].flat().includes(429)) break;
      const delay = Number(response.headers.get('retry-after'));
      if (!(delay > 0)) wrong('a 429 answer must give its delay in Retry-After');
      if (delay > 65) wrong(`too many requests, for ${delay} seconds more: raise the limit while you check`);
      await pause(delay);
    }
    const { status } = response, text = await response.text(), wanted = [expected].flat();
    if (!wanted.includes(status)) {
      if ([404, 405, 501].includes(status)) { mark('missing'); throw new Missing(`${route}: not written yet (${status})`); }
      let said = ''; try { const problem = JSON.parse(text); said = problem.detail ?? problem.message ?? problem.title ?? ''; } catch { /* not JSON */ }
      wrong(`answered ${status}, expected ${wanted.join(' or ')}${said ? `. It says: ${String(said).slice(0, 200)}` : ''}`);
    }
    const declared = resolved(contract, spec.responses[status]), type = (response.headers.get('content-type') ?? '').split(';')[0].trim();
    if (status === 404 && type !== 'application/problem+json') { mark('missing'); throw new Missing(`${route}: not written yet, or its 404 isn't in the application/problem+json format`); }
    // The contract names 401 for the routes kept for the website; 403 is just as right for a key.
    const content = declared ? declared.content : status === 403 ? resolved(contract, contract.components.responses.Forbidden).content : wrong(`${status} isn't in the contract for this route`);
    if (!content) { if (status === 204 && text) wrong('a 204 answer must be empty'); mark(status < 400 ? 'done' : 'refusals'); return { status, headers: response.headers }; }
    const [name] = Object.keys(content);
    if (type !== name) wrong(`${status} answers with ${type || 'no type'}, expected ${name}`);
    let value; try { value = JSON.parse(text); } catch { wrong(`${status} isn't valid JSON`); }
    const found = gaps(contract, content[name].schema, value);
    if (found.length) wrong(`${found.slice(0, 5).join('; ')}${found.length > 5 ? `; and ${found.length - 5} more` : ''}`);
    if (status >= 400 && value.status !== status) wrong(`the "status" of the error is ${value.status}, expected ${status}`);
    mark(status < 400 ? 'done' : 'refusals');
    return { status, headers: response.headers, value };
  }

  async function check(name, run) {
    let state = 'done', message = '';
    try { await run(); } catch (error) {
      state = error instanceof Missing ? 'missing' : error instanceof Waiting ? 'waiting' : 'wrong';
      message = error.message;
    }
    const result = { group, name, state, message };
    results.push(result);
    onResult(result);
  }
  /** The statistics may be computed a little later, in a queue. */
  async function eventually(run) {
    const end = Date.now() + patience * 1000;
    for (;;) try { return await run(); } catch (error) { if (error instanceof Missing || Date.now() >= end) throw error; await pause(Math.min(0.5, patience / 4)); }
  }
  const need = (value, what) => value ?? (() => { throw new Waiting(`needs ${what}`); })();
  const session = (who = 'ada') => ({ Authorization: `Bearer ${need(people[who]?.token, 'an account')}` });
  const key = (secret) => ({ 'X-API-Key': need(secret, 'an API key') });
  const get = (path, options) => call('GET', `${V1}${path}`, 200, options).then(({ value }) => value);

  const run = randomBytes(5).toString('hex'), password = randomBytes(12).toString('base64url');
  const person = (name) => ({ email: `tickwise-check-${name}-${run}@example.com`, username: `check-${name}-${run}`, password });
  const day = (offset) => new Date(now() + offset * 86_400_000).toISOString().slice(0, 10);
  const DAY = day(-3), NEXT = day(-2), instant = (time, date = DAY) => Date.parse(`${date}T${time}:00Z`) / 1000;
  const on = (from, to = from) => ({ from, to });
  const beat = (time, project, extra = {}) => ({ id: randomUUID(), entity: 'src/app.ts', type: 'file', time: instant(time), project, language: 'TypeScript', branch: 'main', editor: 'VS Code', machine: 'check-laptop', category: 'coding', is_write: true, ...extra });
  const ids = {}, secrets = {}, projects = async () => (await get('/projects', { as: session() })).data;
  const human = async (query) => (await get('/stats/summary', { as: session(), query })).totals.human_seconds;

  try {
    group = 'The server';
    let meta = null;
    await check('says how it is', async () => { await call('GET', `${V1}/health`, 200); });
    await check('says its version and what it allows', async () => { meta = await get('/meta'); });
    await check('lists the languages', async () => { must((await get('/languages')).data.length > 0, 'the list of languages is empty'); });

    group = 'Accounts';
    for (const who of ['ada', 'bob']) await check(who === 'ada' ? 'creates an account' : 'creates a second account', async () => {
      const given = person(who), { value } = await call('POST', `${V1}/auth/register`, 201, { body: given });
      people[who] = { ...given, token: value.access_token };
      same(value.user.email, given.email, 'the address of the new account');
      same(value.user.username, given.username, 'the username of the new account');
    });
    await check('refuses an address already used, and a short password', async () => {
      await call('POST', `${V1}/auth/register`, 409, { body: { ...person('ada'), username: `other-${run}`, email: need(people.ada, 'an account').email } });
      await call('POST', `${V1}/auth/register`, 422, { body: { ...person('eve'), password: 'short' } });
    });
    await check('signs in, and refuses a wrong password', async () => {
      const { email } = need(people.ada, 'an account');
      const { value } = await call('POST', `${V1}/auth/login`, 200, { body: { email, password } });
      people.ada.token = value.access_token;
      await call('POST', `${V1}/auth/login`, 422, { body: { email, password: `${password}x` } });
    });
    await check('signs out: the session stops working', async () => {
      const { value } = await call('POST', `${V1}/auth/login`, 200, { body: { email: need(people.ada, 'an account').email, password } });
      const as = { Authorization: `Bearer ${value.access_token}` };
      await call('POST', `${V1}/auth/logout`, 204, { as });
      await call('GET', `${V1}/me`, 401, { as });
    });
    await check('gives nothing without a session or a key', async () => {
      for (const path of ['/me', '/projects', '/stats/today', '/api-keys', '/machines']) await call('GET', `${V1}${path}`, 401);
      await call('GET', `${V1}/me`, 401, { as: { Authorization: 'Bearer nothing' } });
    });
    await check('never says if an address has an account', async () => {
      await call('POST', `${V1}/auth/password/forgot`, 204, { body: { email: need(people.ada, 'an account').email } });
      await call('POST', `${V1}/auth/password/forgot`, 204, { body: { email: `nobody-${run}@example.com` } });
    });
    await check('refuses a false link received by email', async () => {
      await call('POST', `${V1}/auth/password/reset`, 422, { body: { token: `false-${run}`, password } });
      await call('POST', `${V1}/auth/email/verify`, 422, { body: { token: `false-${run}` } });
    });
    await check('starts signing in with GitHub, or says it is off', async () => {
      if (!need(meta, 'the answer of /meta').github_sign_in) { await call('GET', `${V1}/auth/github/redirect`, 404); return; }
      const { headers } = await call('GET', `${V1}/auth/github/redirect`, 302);
      must(URL.canParse(headers.get('location') ?? '') && new URL(headers.get('location')).searchParams.get('state'), 'Location must be a full address, with a "state"');
      await call('GET', `${V1}/auth/github/callback`, 422, { query: { code: 'false', state: `false-${run}` } });
    });

    group = 'Settings';
    await check('keeps the profile', async () => {
      await call('PATCH', `${V1}/me`, 200, { as: session(), body: { name: 'Ada Check' } });
      same((await get('/me', { as: session() })).name, 'Ada Check', 'the name');
    });
    await check('keeps the time settings', async () => {
      same((await get('/me/settings', { as: session() })).idle_timeout_minutes, 15, 'the idle timeout of a new account');
      await call('PATCH', `${V1}/me/settings`, 200, { as: session(), body: { timezone: 'UTC', idle_timeout_minutes: 15, week_start: 'monday' } });
      same((await get('/me/settings', { as: session() })).timezone, 'UTC', 'the time zone');
    });
    await check('refuses impossible settings', async () => {
      for (const body of [{ idle_timeout_minutes: 0 }, { idle_timeout_minutes: 61 }, { timezone: 'Mars/Base' }]) await call('PATCH', `${V1}/me/settings`, 422, { as: session(), body });
    });
    await check('keeps the masking choices', async () => {
      const before = await get('/me/privacy', { as: session() });
      await call('PATCH', `${V1}/me/privacy`, 200, { as: session(), body: { hide_file_names: !before.hide_file_names, exclude: ['secret/**'] } });
      const after = await get('/me/privacy', { as: session() });
      same(after.hide_file_names, !before.hide_file_names, 'hide_file_names');
      same(after.exclude.join(), 'secret/**', 'exclude');
      await call('PATCH', `${V1}/me/privacy`, 200, { as: session(), body: { hide_file_names: false, hide_folder_names: false, hide_branch_names: false, hide_project_names: false, exclude: [] } });
    });

    group = 'Keys and devices';
    const newKey = async (body, who) => (await call('POST', `${V1}/api-keys`, 201, { as: session(who), body: { name: 'Check', ...body } })).value;
    await check('creates a key, and shows its secret only once', async () => {
      const made = await newKey({ scopes: ['heartbeats:write', 'heartbeats:read', 'stats:read', 'projects:read', 'account:read'] });
      secrets.full = made.secret;
      must(made.secret.startsWith('tw_'), 'the secret must start with "tw_"');
      const list = await get('/api-keys', { as: session() });
      must(list.data.some(({ id }) => id === made.key.id), 'the new key isn\'t in the list');
      must(!JSON.stringify(list).includes(made.secret), 'the list shows the secret');
      await get('/me', { as: key(made.secret) });
    });
    await check('limits a key to its permissions', async () => {
      const { secret } = await newKey({ scopes: ['heartbeats:write'] });
      await call('GET', `${V1}/stats/today`, 403, { as: key(secret) });
      await call('GET', `${V1}/me`, 403, { as: key(secret) });
    });
    await check('keeps the keys and the deletions for the website', async () => {
      await call('GET', `${V1}/api-keys`, [401, 403], { as: key(secrets.full) });
      await call('POST', `${V1}/api-keys`, [401, 403], { as: key(secrets.full), body: { name: 'No', scopes: ['stats:read'] } });
      await call('DELETE', `${V1}/heartbeats`, [401, 403], { as: key(secrets.full), query: on(day(-900)) });
      await call('DELETE', `${V1}/me`, [401, 403], { as: key(secrets.full) });
    });
    await check('stops a revoked key', async () => {
      const made = await newKey({ scopes: ['account:read'] });
      await call('DELETE', `${V1}/api-keys/{api_key_id}`, 204, { as: session(), params: { api_key_id: made.key.id } });
      await call('GET', `${V1}/me`, 401, { as: key(made.secret) });
      await call('DELETE', `${V1}/api-keys/{api_key_id}`, 404, { as: session(), params: { api_key_id: made.key.id } });
    });
    await check('refuses a key without a known permission', async () => {
      for (const scopes of [[], ['everything']]) await call('POST', `${V1}/api-keys`, 422, { as: session(), body: { name: 'No', scopes } });
    });
    const device = async () => (await call('POST', `${V1}/auth/device`, 201, { body: { client_name: 'VS Code', machine_name: 'check-laptop' } })).value;
    const poll = (device_code, expected) => call('POST', `${V1}/auth/device/token`, expected, { body: { device_code } });
    await check('connects an editor after a yes on the website', async () => {
      const { device_code, user_code, interval } = await device();
      await poll(device_code, 428);
      await call('POST', `${V1}/auth/device/approve`, 204, { as: session(), body: { user_code, approve: true } });
      await pause(Math.min(interval, 5));
      const { value } = await poll(device_code, 200);
      await get('/me/privacy', { as: key(value.api_key) });
      await poll(device_code, [404, 422]);
    });
    await check('refuses an editor after a no, and an unknown code', async () => {
      const { device_code, user_code } = await device();
      await call('POST', `${V1}/auth/device/approve`, 204, { as: session(), body: { user_code, approve: false } });
      await poll(device_code, 422);
      await call('POST', `${V1}/auth/device/approve`, 422, { as: session(), body: { user_code: 'ZZZZ-0000', approve: true } });
      await poll(`false-${run}`, 404);
    });

    group = 'Receiving time';
    const send = async (heartbeats, expected = 202) => (await call('POST', `${V1}/heartbeats/batch`, expected, { as: key(secrets.full), body: { heartbeats } })).value;
    // 2 minutes of work, 13 of pause, 1 of work: the example of docs/specification.md. Then two instants 15 minutes apart.
    const shop = [['10:00'], ['10:02'], ['10:15'], ['10:16', { entity: 'src/cart.py', language: 'Python', branch: 'cart' }]].map(([time, extra]) => beat(time, 'check-shop', extra));
    const blog = ['14:00', '14:15'].map((time) => beat(time, 'check-blog'));
    await check('accepts a batch, in the order it was sent', async () => {
      const answer = await send([...shop, ...blog]);
      same(answer.accepted, 6, 'accepted');
      same(answer.results.map(({ id }) => id).join(), [...shop, ...blog].map(({ id }) => id).join(), 'the order of the results');
    });
    await check('counts what is sent twice only once', async () => {
      const answer = await send([...shop, ...blog]);
      same(answer.duplicates, 6, 'duplicates');
      same(answer.accepted, 0, 'accepted');
    });
    await check('accepts one heartbeat alone', async () => {
      same((await call('POST', `${V1}/heartbeats`, 202, { as: key(secrets.full), body: shop[0] })).value.status, 'duplicate', 'the status of a heartbeat already sent');
    });
    await check('refuses a field that could hold code, and keeps the rest of the batch', async () => {
      const bad = { ...beat('10:01', 'check-shop'), content: 'const secret = 1' }, answer = await send([bad, shop[0]]);
      same(answer.rejected, 1, 'rejected');
      same(answer.results[0].status, 'rejected', 'the status of the first heartbeat');
      same(answer.duplicates, 1, 'duplicates');
    });
    await check('refuses an empty batch, and more than 100 heartbeats', async () => {
      await send([], 422);
      await send(Array.from({ length: 101 }, () => beat('03:00', 'check-shop')), 422);
    });
    await check('gives back the heartbeats of a day', async () => {
      const { data } = await get('/heartbeats', { as: key(secrets.full), query: on(DAY) });
      same(data.length, 6, 'the number of heartbeats');
      same(data.find(({ id }) => id === shop[3].id)?.entity, 'src/cart.py', 'the file of a heartbeat');
    });

    group = 'Counting time';
    await check('gives 16 minutes to 2 of work, 13 of pause and 1 of work', () => eventually(async () => {
      for (const project of await projects()) ids[project.name] = project.id;
      same(await human({ ...on(DAY), project_id: need(ids['check-shop'], 'the project "check-shop" in /projects') }), 960, 'the time of the project');
    }));
    await check('counts a pause exactly as long as the timeout', () => eventually(async () => {
      same(await human({ ...on(DAY), project_id: need(ids['check-blog'], 'the project "check-blog" in /projects') }), 900, 'the time of the project');
      same(await human(on(DAY)), 1860, 'the time of the day');
    }));
    await check('counts again when the timeout changes', async () => {
      const set = (minutes) => call('PATCH', `${V1}/me/settings`, 200, { as: session(), body: { idle_timeout_minutes: minutes } });
      try { await set(10); await eventually(async () => same(await human(on(DAY)), 180, 'the time of the day, with a timeout of 10 minutes')); } finally { await set(15); }
      await eventually(async () => same(await human(on(DAY)), 1860, 'the time of the day, back to 15 minutes'));
    });
    await check('adds up the same way everywhere', () => eventually(async () => {
      for (const by of ['project', 'language', 'editor', 'machine', 'branch', 'file', 'category']) {
        const { items } = await get('/stats/breakdown', { as: session(), query: { ...on(DAY), by } });
        same(items.reduce((sum, item) => sum + item.human_seconds, 0), 1860, `the total by ${by}`);
      }
      for (const interval of ['15m', 'hour', 'day']) {
        const { points, interval: given } = await get('/stats/timeline', { as: session(), query: { ...on(DAY), interval } });
        same(given, interval, 'the interval of the timeline');
        same(points.reduce((sum, point) => sum + point.human_seconds, 0), 1860, `the total of the timeline by ${interval}`);
      }
      const { data } = await get('/stats/durations', { as: session(), query: on(DAY) });
      same(data.reduce((sum, item) => sum + item.seconds, 0), 1860, 'the total of the durations');
    }));
    await check('starts the day at midnight where the person is', async () => {
      await send([beat('22:30', 'check-night'), beat('22:40', 'check-night')]);
      const set = (timezone) => call('PATCH', `${V1}/me/settings`, 200, { as: session(), body: { timezone } });
      await eventually(async () => same(await human(on(DAY)), 2460, 'the time of the day in UTC'));
      try {
        await set('Asia/Tokyo');
        await eventually(async () => { same(await human(on(DAY)), 1860, 'the time of the day in Tokyo'); same(await human(on(NEXT)), 600, 'the time of the next day in Tokyo'); });
        const { points } = await get('/stats/timeline', { as: session(), query: { ...on(DAY), interval: 'day' } });
        same(new Date(points[0]?.start ?? 0).toISOString(), new Date(instant('15:00', day(-4)) * 1000).toISOString(), 'midnight in Tokyo, in UTC');
      } finally { await set('UTC'); }
    });
    await check('answers for today', async () => { same((await get('/stats/today', { as: key(secrets.full) })).date, day(0), 'the date'); });
    await check('refuses dates that make no sense', async () => {
      for (const query of [{}, on('yesterday'), on(DAY, day(-9))]) await call('GET', `${V1}/stats/summary`, 422, { as: session(), query });
      await call('GET', `${V1}/stats/breakdown`, 422, { as: session(), query: { ...on(DAY), by: 'mood' } });
    });

    group = 'Projects and machines';
    const shopId = () => ({ project_id: need(ids['check-shop'], 'the project "check-shop"') });
    await check('shows a project, its branches and its files', async () => {
      same((await get('/projects/{project_id}', { as: session(), params: shopId() })).name, 'check-shop', 'the name of the project');
      const branches = await get('/projects/{project_id}/branches', { as: session(), params: shopId(), query: on(DAY) });
      same(branches.data.map(({ name }) => name).sort().join(), 'cart,main', 'the branches');
      const files = await get('/projects/{project_id}/files', { as: session(), params: shopId(), query: on(DAY) });
      same(files.data.map(({ path }) => path).sort().join(), 'src/app.ts,src/cart.py', 'the files');
    });
    await check('changes a project', async () => {
      const { value } = await call('PATCH', `${V1}/projects/{project_id}`, 200, { as: session(), params: shopId(), body: { hourly_rate: 45.5, archived: true } });
      same(value.hourly_rate, 45.5, 'the hourly rate');
      must(!(await get('/projects', { as: session(), query: { archived: 'false' } })).data.some(({ id }) => id === shopId().project_id), 'an archived project is still in the list without the archived ones');
      await call('PATCH', `${V1}/projects/{project_id}`, 200, { as: session(), params: shopId(), body: { archived: false } });
    });
    await check('doesn\'t know a project that doesn\'t exist', async () => { await call('GET', `${V1}/projects/{project_id}`, 404, { as: session(), params: { project_id: randomUUID() } }); });
    await check('merges two projects without losing time', async () => {
      const source = need(ids['check-blog'], 'the project "check-blog"');
      await call('POST', `${V1}/projects/{project_id}/merge`, 202, { as: session(), params: shopId(), body: { source_project_id: source } });
      await eventually(async () => {
        must(!(await projects()).some(({ id }) => id === source), 'the merged project is still in the list');
        same(await human({ ...on(DAY), ...shopId() }), 1860, 'the time of the two projects together');
      });
    });
    await check('lists, renames and removes a machine', async () => {
      const list = async () => (await get('/machines', { as: session() })).data;
      const machine = (await list()).find(({ name }) => name === 'check-laptop');
      must(machine, 'the machine "check-laptop" isn\'t in the list');
      const options = { as: session(), params: { machine_id: machine.id } };
      same((await call('PATCH', `${V1}/machines/{machine_id}`, 200, { ...options, body: { name: 'Studio' } })).value.name, 'Studio', 'the name of the machine');
      await call('DELETE', `${V1}/machines/{machine_id}`, 204, options);
      must(!(await list()).some(({ id }) => id === machine.id), 'the machine is still in the list');
    });

    group = 'Everyone at home';
    await check('hides a person\'s projects, time and keys from another', async () => {
      const as = session('bob');
      same((await get('/projects', { as })).data.length, 0, 'the number of projects of a new account');
      same((await get('/stats/summary', { as, query: on(DAY) })).totals.human_seconds, 0, 'the time of a new account');
      same((await get('/heartbeats', { as, query: on(DAY) })).data.length, 0, 'the heartbeats of a new account');
      same((await get('/api-keys', { as })).data.length, 0, 'the number of keys of a new account');
      for (const [method, path, body] of [['GET', ''], ['PATCH', '', { name: 'mine' }], ['GET', '/files']]) await call(method, `${V1}/projects/{project_id}${path}`, 404, { as, params: shopId(), body, query: path ? on(DAY) : undefined });
    });

    group = 'Tools made for WakaTime';
    const basic = (secret) => ({ Authorization: `Basic ${Buffer.from(need(secret, 'a key for WakaTime')).toString('base64')}` });
    const wakatime = (time) => ({ entity: '/home/ada/check-waka/main.go', type: 'file', category: 'coding', project: 'check-waka', language: 'Go', is_write: true, time });
    await check('creates a key these tools accept', async () => {
      const { secret, wakatime_url } = await newKey({ scopes: ['heartbeats:write', 'stats:read', 'projects:read'], format: 'wakatime' });
      must(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(secret), 'the secret must be a UUID, version 4, in lower case');
      must(wakatime_url?.endsWith('/api/wakatime/v1'), `wakatime_url is ${wakatime_url}, expected the address that ends with /api/wakatime/v1`);
      secrets.wakatime = secret;
    });
    await check('receives their time', async () => {
      await call('POST', `${WAKATIME}/heartbeats`, 202, { as: basic(secrets.wakatime), body: wakatime(instant('18:00')) });
      const { value } = await call('POST', `${WAKATIME}/heartbeats.bulk`, 202, { as: basic(`${need(secrets.wakatime, 'a key for WakaTime')}:`), body: [instant('18:05'), instant('18:10')].map(wakatime) });
      same(value.responses.length, 2, 'the number of answers');
      for (const [answer, status] of value.responses) must(answer?.data && status === 201, `each answer must be [{"data": …}, 201], received ${JSON.stringify([answer, status])}`);
      await eventually(async () => {
        const id = need((await projects()).find(({ name }) => name === 'check-waka')?.id, 'the project "check-waka" in /projects');
        same(await human({ ...on(DAY), project_id: id }), 600, 'the time received');
      });
    });
    await check('gives them today\'s total, at both addresses', async () => {
      for (const path of ['statusbar', 'status_bar']) await call('GET', `${WAKATIME}/${path}/today`, 200, { as: basic(secrets.wakatime) });
      await call('GET', `${WAKATIME}/statusbar/today`, 401, { as: basic(randomUUID()) });
    });

    group = 'Leaving';
    await check('deletes the heartbeats of a period, and their time', async () => {
      const { value } = await call('DELETE', `${V1}/heartbeats`, 200, { as: session(), query: on(DAY) });
      must(value.deleted > 0, 'nothing was deleted');
      await eventually(async () => same(await human(on(DAY)), 0, 'the time left that day'));
    });
  } finally {
    group = 'Leaving';
    for (const who of Object.keys(people)) await check(who === 'ada' ? 'deletes the account' : 'deletes the second account', async () => {
      await call('DELETE', `${V1}/me`, 202, { as: session(who) });
      people[who].gone = true;
    });
  }
  return { results, routes, left: Object.values(people).filter(({ gone }) => !gone).map(({ email }) => email) };
}

const SIGNS = { done: '✓', missing: '·', waiting: '·', wrong: '✗' };

export function report({ routes, results, left }, paint) {
  const of = (state) => [...routes].filter(([, found]) => found === state).map(([route]) => route), count = (state) => results.filter((result) => result.state === state).length;
  const lines = ['', paint.section('Result'), paint.row('Routes', `${of('done').length} of ${routes.size} answer as the contract says`), paint.row('Checks', `${count('done')} passed, ${count('wrong')} failed, ${count('missing') + count('waiting')} waiting`)];
  for (const [state, title] of [['wrong', 'To fix'], ['missing', 'Not written yet'], ['refusals', 'Only refusals were checked: a link or a person is needed'], ['untested', 'Not reached']]) {
    if (of(state).length) lines.push('', paint.section(title), ...of(state).map((route) => `     ${route}`));
  }
  if (left.length) lines.push('', paint.section('Left on the server'), paint.note('These accounts of the check could not be deleted:'), ...left.map((email) => `     ${email}`));
  return [...lines, ''].join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const given = process.argv.slice(2), address = given.find((word) => !word.startsWith('-')) ?? 'http://localhost:8000';
  if (!URL.canParse(address) || !/^https?:$/.test(new URL(address).protocol)) fail(`"${address}" isn't an address. For example: pnpm check:server http://localhost:8000`);
  if (!isNear(address) && !given.includes('--remote')) fail(`${new URL(address).host} isn't on this computer. The check creates two accounts there, then deletes them. If this server is yours, add --remote.`);
  await hello('Checks a server against the contract, for version 0.1.');
  const paint = painter();
  try { await fetch(address, { redirect: 'manual', signal: AbortSignal.timeout(10_000) }); } catch { fail(`Nothing answers at ${address}. Start the server first.`); }
  console.log(paint.row('Server', paint.link(address)));
  let shown = '';
  const outcome = await checkServer(address, { onResult: ({ group, name, state, message }) => {
    if (group !== shown) console.log(`\n${paint.section(shown = group)}`);
    const sign = SIGNS[state];
    console.log(`     ${state === 'done' ? paint.blue(sign) : state === 'wrong' ? paint.orange(sign) : paint.dim(sign)}  ${name}${message ? `\n        ${paint.dim(message)}` : ''}`);
  } });
  console.log(report(outcome, paint));
  process.exitCode = outcome.results.every(({ state }) => state === 'done') ? 0 : 1;
}
