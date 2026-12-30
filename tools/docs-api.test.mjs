import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { routes, TARGET, text } from './docs-api.mjs';

test('the documentation lists the routes of the contract', () => {
  assert.equal(readFileSync(TARGET, 'utf8').replace(/\r\n/g, '\n'), text(), 'The contract changed: run `pnpm docs:api`.');
});

test('a route says who can call it and what it takes', () => {
  const find = (method, path) => routes().flatMap((group) => group.routes).find((route) => route.method === method && route.path === path);
  assert.equal(find('GET', '/api/v1/health').access, 'public');
  assert.equal(find('DELETE', '/api/v1/heartbeats').access, 'session');
  const summary = find('GET', '/api/v1/stats/summary');
  assert.equal(summary.access, 'stats:read');
  assert.deepEqual(summary.params[0], { name: 'from', type: 'string (date)', required: true });
  assert.deepEqual(find('POST', '/api/v1/heartbeats/batch').body.map(({ name, type }) => [name, type]), [['heartbeats', 'list of object']]);
});
