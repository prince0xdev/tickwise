import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadServer, p95 } from './load-server.mjs';
import { createMockApi } from './mock-api.mjs';

test('gives the value 95% of the measures stay under', () => {
  assert.equal(p95(Array.from({ length: 100 }, (_, index) => 100 - index)), 95);
  assert.equal(p95([7]), 7);
});

test('measures every answer, and deletes its accounts', async () => {
  const log = console.log;
  console.log = () => {};
  const api = createMockApi({ empty: true });
  try {
    const result = await loadServer(await api.listen(), { people: 2, clients: 3, batches: 2, reads: 1, beatsPerDay: 4 });
    assert.equal(result.batch.length, 4);
    assert.equal(result.dashboard.length, 12);
    assert.ok(result.freshness > 0);
    assert.equal(api.state.requests.filter(({ method, path }) => method === 'DELETE' && path === '/api/v1/me').length, 2);
  } finally { await api.close(); console.log = log; }
});

test('says which route fails', async () => {
  const api = createMockApi({ empty: true }), address = await api.listen();
  api.state.failure = { status: 500 };
  try { await assert.rejects(loadServer(address), /POST \/auth\/register answered 500/); } finally { await api.close(); }
});
