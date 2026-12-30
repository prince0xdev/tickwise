import { appendFileSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_PRIVACY, TickwiseClient, type Privacy } from '@tickwise/core';
// @ts-expect-error The test server is written in JavaScript.
import { createMockApi } from '../../../tools/mock-api.mjs';
import { Queue } from '../src/queue.ts';
import { maskEntry, Sender, type SentBatch } from '@tickwise/core';
import type { Entry } from '@tickwise/core';

const folder = () => mkdtempSync(join(tmpdir(), 'tickwise-file-'));
const entry = (index = 0, more: Partial<Entry['beat']> = {}): Entry => ({
  path: `/home/ada/app/src/f${index}.ts`,
  beat: { id: randomUUID(), entity: `src/f${index}.ts`, type: 'file', time: 1_798_500_000 + index, project: 'app', branch: 'feat/acme', language: 'TypeScript', ...more },
});
const dead = () => false;

describe('file durable', () => {
  it('survives a stop and ignores a cut line', () => {
    const path = folder();
    const first = new Queue(path, { pid: 1001 });
    first.add(entry(1)); first.add(entry(2));
    appendFileSync(join(path, readdirSync(path)[0]!), '{"path":"/x","be');
    const second = new Queue(path, { pid: 1002, isAlive: dead });
    expect(second.entries.map((item) => item.beat.entity)).toEqual(['src/f1.ts', 'src/f2.ts']);
    expect(readdirSync(path)).toHaveLength(1);
    second.remove(new Set(second.entries.map((item) => item.beat.id)));
    expect(readdirSync(path)).toHaveLength(0);
  });
  it('leaves the queue of a window that is still open', () => {
    const path = folder();
    new Queue(path, { pid: 1001 }).add(entry());
    expect(new Queue(path, { pid: 1002, isAlive: () => true }).size).toBe(0);
  });
  it('reads an interrupted pickup again without counting twice', () => {
    const path = folder(), item = entry();
    writeFileSync(join(path, 'file-7-abc.jsonl.8.reprise'), `${JSON.stringify(item)}\n`);
    writeFileSync(join(path, 'file-8-abc.jsonl'), `${JSON.stringify(item)}\n`);
    expect(new Queue(path, { pid: 9, isAlive: dead }).size).toBe(1);
    expect(readdirSync(path)).toHaveLength(1);
  });
  it('keeps the most recent ones when the limit is reached', () => {
    const path = folder(), queue = new Queue(path, { limit: 3 });
    for (let index = 0; index < 5; index++) queue.add(entry(index));
    expect(queue.entries.map((item) => item.beat.entity)).toEqual(['src/f2.ts', 'src/f3.ts', 'src/f4.ts']);
    expect(readFileSync(join(path, readdirSync(path)[0]!), 'utf8').trim().split('\n')).toHaveLength(3);
  });
});

describe('masquage avant l’envoi', () => {
  it('masks names and keeps the extension', () => {
    const beat = maskEntry(entry(), { ...DEFAULT_PRIVACY, hide_file_names: true, hide_branch_names: true, hide_project_names: true });
    expect(beat).toMatchObject({ entity: 'masqué.ts', branch: null, project: 'Projet masqué' });
  });
  it('excludes with the full path, and include wins', () => {
    expect(maskEntry(entry(), { ...DEFAULT_PRIVACY, exclude: ['/ada/app/'] })).toBeNull();
    expect(maskEntry(entry(), { ...DEFAULT_PRIVACY, exclude: ['/ada/'], include: ['/app/'] })).not.toBeNull();
  });
});

describe('sending to the test server', () => {
  let close = async () => {};
  afterEach(() => close());
  async function setup(options: { key?: string } = {}) {
    const api = createMockApi({ empty: true });
    const baseUrl: string = await api.listen();
    close = () => api.close();
    const client = new TickwiseClient({ baseUrl, apiKey: () => options.key ?? 'tw_test_demo' });
    const queue = new Queue(folder()), sent: SentBatch[] = [];
    let time = 1_000_000;
    const sender = new Sender({
      queue, privacy: () => client.request<Privacy>('GET', '/me/privacy'), send: (beats) => client.sendHeartbeats(beats), onSent: (batch) => sent.push(batch), now: () => time, random: () => 0.5,
    });
    const batches = () => api.state.requests.filter((request: { path: string }) => request.path.endsWith('/batch'));
    return { api, client, queue, sender, sent, batches, wait: (ms: number) => { time += ms; } };
  }

  it('empties 250 entries in three batches', async () => {
    const { api, queue, sender, sent, batches } = await setup();
    for (let index = 0; index < 250; index++) queue.add(entry(index));
    await sender.flush();
    expect(batches().map((request: { body: { heartbeats: unknown[] } }) => request.body.heartbeats.length)).toEqual([100, 100, 50]);
    expect([api.state.heartbeats.size, queue.size, sender.state, sent.length]).toEqual([250, 0, 'ok', 3]);
  });

  it('keeps everything during an outage, waits longer and longer, then resumes', async () => {
    const { api, queue, sender, wait } = await setup();
    queue.add(entry());
    api.state.failure = { status: 503 };
    await sender.flush();
    expect([sender.state, queue.size, sender.retryAt]).toEqual(['error', 1, 1_005_000]);
    wait(4_999); api.state.failure = null;
    await sender.flush();
    expect(queue.size).toBe(1); // Too early: no call.
    api.state.failure = { status: 503 }; wait(1);
    await sender.flush();
    expect(sender.retryAt).toBe(1_015_000);
    api.state.failure = null; wait(10_000);
    await sender.flush();
    expect([sender.state, queue.size, api.state.heartbeats.size]).toEqual(['ok', 0, 1]);
  });

  it('respecte Retry-After', async () => {
    const { api, queue, sender } = await setup();
    queue.add(entry());
    api.state.failure = { status: 429, retryAfter: 90 };
    await sender.flush();
    expect(sender.retryAt).toBe(1_090_000);
  });

  it('doesn’t create a duplicate if the answer was lost', async () => {
    const { api, client, queue, sender, sent } = await setup();
    const item = entry();
    await client.sendHeartbeats([item.beat]);
    queue.add(item);
    await sender.flush();
    expect([api.state.heartbeats.size, sent[0]!.duplicates, queue.size]).toEqual([1, 1, 0]);
  });

  it('sets a refused entry aside without blocking the others', async () => {
    const { api, queue, sender, sent } = await setup();
    queue.add(entry(1)); queue.add(entry(2, { type: 'inconnu' as never })); queue.add(entry(3));
    await sender.flush();
    expect([api.state.heartbeats.size, queue.size, sent[0]!.rejected]).toEqual([2, 0, 1]);
  });

  it('splits a fully refused batch to find the faulty entry', async () => {
    const queue = new Queue(folder()), good: string[] = [];
    for (let index = 0; index < 5; index++) queue.add(entry(index));
    const { ApiError } = await import('@tickwise/core');
    const sender = new Sender({ queue, privacy: async () => DEFAULT_PRIVACY, send: async (beats) => {
      if (beats.some((beat) => beat.entity === 'src/f3.ts')) throw new ApiError(422, 'invalid', 'Lot refusé.');
      good.push(...beats.map((beat) => beat.entity));
      return { accepted: beats.length, duplicates: 0, rejected: 0, results: beats.map((beat) => ({ id: beat.id, status: 'accepted' })) };
    } });
    await sender.flush();
    expect([good.sort(), queue.size, sender.state]).toEqual([['src/f0.ts', 'src/f1.ts', 'src/f2.ts', 'src/f4.ts'], 0, 'ok']);
  });

  it('sends nothing if the masking settings are unreadable or the key is refused', async () => {
    const { queue, sender, batches } = await setup({ key: 'tw_fausse' });
    queue.add(entry());
    await sender.flush();
    expect([sender.state, queue.size, batches().length]).toEqual(['auth', 1, 0]);
  });

  it('applies the account’s settings before sending', async () => {
    const { api, queue, sender } = await setup();
    Object.assign(api.state.privacy, { hide_file_names: true, exclude: ['/secret/'] });
    queue.add(entry()); queue.add({ ...entry(), path: '/home/ada/secret/x.ts' });
    await sender.flush();
    expect([...api.state.heartbeats.values()].map((beat: { entity: string }) => beat.entity)).toEqual(['masqué.ts']);
    expect(queue.size).toBe(0);
  });
});
