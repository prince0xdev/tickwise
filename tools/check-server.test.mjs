import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { after, before, test } from 'node:test';
import { checkServer, isNear, report, routesOf } from './check-server.mjs';
import { gaps, readContract } from './contract.mjs';
import { createMockApi } from './mock-api.mjs';
import { painter } from './terminal.mjs';

const ALONE = 'hides a person\'s projects, time and keys from another';
let log;
before(() => { log = console.log; console.log = () => {}; });
after(() => { console.log = log; });

/** The test server, seen through someone who changes its answers. */
async function through(change) {
  const api = createMockApi({ empty: true }), target = new URL(await api.listen());
  const proxy = createServer((incoming, outgoing) => {
    incoming.pipe(request({ host: target.hostname, port: target.port, method: incoming.method, path: incoming.url, headers: incoming.headers }, async (response) => {
      const chunks = [];
      for await (const chunk of response) chunks.push(chunk);
      const answer = { status: response.statusCode, type: response.headers['content-type'], text: Buffer.concat(chunks).toString() };
      Object.assign(answer, change(`${incoming.method} ${incoming.url.split('?')[0]}`, answer));
      const { 'content-length': _, ...headers } = response.headers;
      outgoing.writeHead(answer.status, { ...headers, ...(answer.type && { 'content-type': answer.type }) }).end(answer.text);
    }));
  });
  await new Promise((resolve) => { proxy.listen(0, '127.0.0.1', resolve); });
  return { address: `http://127.0.0.1:${proxy.address().port}`, close: async () => { proxy.close(); proxy.closeAllConnections(); await api.close(); } };
}

test('the test server follows the contract, except that everyone shares its data', async () => {
  const api = createMockApi({ empty: true }), outcome = await checkServer(await api.listen(), { patience: 0.2 });
  await api.close();
  assert.deepEqual(outcome.results.filter(({ state }) => state !== 'done').map(({ name }) => name), [ALONE]);
  assert.deepEqual([...outcome.routes].filter(([, state]) => state !== 'done'), [['POST /api/v1/auth/password/reset', 'refusals'], ['POST /api/v1/auth/email/verify', 'refusals'], ['GET /api/v1/auth/github/callback', 'refusals']]);
  assert.equal(outcome.routes.size, 46);
  assert.deepEqual(outcome.left, []);
});

test('names what is wrong and what isn\'t written, and always tries to delete its accounts', async () => {
  const server = await through((route, { status, text }) => {
    if (route === 'GET /api/v1/me') return status === 200 ? { text: JSON.stringify({ ...JSON.parse(text), password_hash: 'x' }) } : {};
    if (route === 'GET /api/v1/stats/summary' && status === 200) { const value = JSON.parse(text); value.totals.human_seconds += 60; return { text: JSON.stringify(value) }; }
    if (route === 'GET /api/v1/machines') return { status: 404, type: 'text/html', text: 'Not Found' };
    if (route === 'DELETE /api/v1/me') return { status: 500, type: 'application/json', text: '{"message":"Broken"}' };
    return {};
  });
  const outcome = await checkServer(server.address, { patience: 0.1 });
  await server.close();
  const found = (name) => outcome.results.find((result) => result.name === name);
  assert.match(found('keeps the profile').message, /GET \/api\/v1\/me: answer\.password_hash isn't in the contract/);
  assert.match(found('gives 16 minutes to 2 of work, 13 of pause and 1 of work').message, /is 1020, expected 960/);
  assert.equal(found('lists, renames and removes a machine').state, 'missing');
  assert.equal(outcome.routes.get('GET /api/v1/machines'), 'missing');
  assert.equal(outcome.left.length, 2);
  const text = report(outcome, painter(1));
  for (const part of ['TO FIX', 'NOT WRITTEN YET', 'LEFT ON THE SERVER', 'tickwise-check-ada-']) assert.ok(text.includes(part), part);
});

test('an empty server only has waiting checks, not a list of errors', async () => {
  const server = createServer((_, response) => { response.writeHead(404).end(); });
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const { results, routes, left } = await checkServer(`http://127.0.0.1:${server.address().port}`, { patience: 0 });
  server.close();
  assert.deepEqual(left, []);
  assert.ok(results.every(({ state }) => state === 'missing' || state === 'waiting'), JSON.stringify(results.filter(({ state }) => state === 'wrong' || state === 'done')));
  assert.ok(![...routes.values()].includes('done'));
});

test('stays on this computer unless told otherwise', () => {
  for (const near of ['http://localhost:8000', 'http://127.0.0.1', 'http://192.168.1.4:80', 'http://[::1]:8000', 'http://172.20.0.2']) assert.ok(isNear(near), near);
  for (const far of ['https://tickwise.example.com', 'http://8.8.8.8', 'http://localhost.example.com', 'http://172.40.0.1', 'http://10.example.com']) assert.ok(!isNear(far), far);
});

test('compares an answer with the contract', () => {
  const contract = readContract(), schema = { $ref: '#/components/schemas/HeartbeatResult' }, id = '0193f0a2-0000-7000-8000-000000000501';
  assert.equal(routesOf(contract).length, 46);
  assert.deepEqual(gaps(contract, schema, { id, status: 'accepted' }), []);
  assert.deepEqual(gaps(contract, schema, { id: 5, status: 'ok', code: 'x' }), ["answer.code isn't in the contract", 'answer.id is of type number, expected string', 'answer.status is "ok", expected one of: accepted, duplicate, rejected']);
  assert.match(gaps(contract, { type: 'string', format: 'date-time' }, '2027-02-10 15:00')[0], /expected a UTC date/);
});
