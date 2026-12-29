import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_PRIVACY, type Entry, maskEntry, Sender, TickwiseClient } from '@tickwise/core';
// @ts-expect-error Le serveur de test est en JavaScript.
import { createMockApi } from '../../../tools/mock-api.mjs';
import { Collector } from '../src/collector.ts';
import { Queue } from '../src/queue.ts';
import { measuredSite, normalizeSite, originOf, serverOrigin, visitOf } from '../src/sites.ts';

const SITES = ['github.com', 'gitlab.com', 'localhost', 'docs.example.com', '192.168.1.4'];
const where = { editor: 'Chrome', machine: null };

describe('sites', () => {
  it('nettoie ce que la personne écrit', () => {
    expect(['https://www.GitHub.com/a/b?c=1', 'docs.example.com', 'localhost:3000', '192.168.1.4:80'].map(normalizeSite)).toEqual(['github.com', 'docs.example.com', 'localhost', '192.168.1.4']);
    for (const wrong of ['', 'bonjour', 'deux mots.com', 'chrome://extensions', 'file:///etc/passwd', 'javascript:alert(1)']) expect(normalizeSite(wrong), wrong).toBeNull();
  });
  it('ne demande que l’accès utile', () => {
    expect(SITES.map(originOf)).toEqual(['*://*.github.com/*', '*://*.gitlab.com/*', '*://localhost/*', '*://*.docs.example.com/*', '*://192.168.1.4/*']);
    expect(serverOrigin('http://127.0.0.1:8000')).toBe('http://127.0.0.1/*');
  });
  it('couvre les sous-domaines, pas les sosies', () => {
    expect(measuredSite('gist.github.com', SITES)).toBe('github.com');
    expect(measuredSite('evilgithub.com', SITES)).toBeNull();
    expect(measuredSite('github.com.evil.test', SITES)).toBeNull();
    expect(measuredSite('a.docs.example.com', ['example.com', 'docs.example.com'])).toBe('docs.example.com');
  });
});

describe('ce qui est retenu d’une page', () => {
  const read = (address: string) => { const visit = visitOf(address, SITES); return visit && [visit.site, visit.project, visit.category]; };
  it('trouve le projet et la relecture', () => {
    expect(read('https://github.com/ada/boutique-api')).toEqual(['github.com', 'boutique-api', 'browsing']);
    expect(read('https://github.com/ada/boutique-api/pull/12/files')).toEqual(['github.com', 'boutique-api', 'code_reviewing']);
    expect(read('https://gitlab.com/groupe/sous/app/-/merge_requests/3')).toEqual(['gitlab.com', 'app', 'code_reviewing']);
  });
  it('n’invente pas de projet', () => {
    for (const path of ['', 'settings/profile', 'orgs/ada/people', 'notifications', 'ada', 'copilot/x']) expect(read(`https://github.com/${path}`)).toEqual(['github.com', null, 'browsing']);
    expect(read('https://gitlab.com/groupe/sous/app')).toEqual(['gitlab.com', null, 'browsing']);
    expect(read('https://gist.github.com/ada/123')).toEqual(['github.com', null, 'browsing']);
    const allForges = [...SITES, 'codeberg.org', 'bitbucket.org'];
    expect(visitOf('https://codeberg.org/repo/create', allForges)).toEqual({ site: 'codeberg.org', project: null, category: 'browsing' });
    expect(visitOf('https://codeberg.org/user/settings', allForges)).toEqual({ site: 'codeberg.org', project: null, category: 'browsing' });
    expect(visitOf('https://bitbucket.org/workspaces/x', allForges)).toEqual({ site: 'bitbucket.org', project: null, category: 'browsing' });
    // Un mot réservé sur un site ne masque pas un vrai compte sur un autre.
    expect(visitOf('https://github.com/workspaces/my-app', allForges)?.project).toBe('my-app');
    expect(visitOf('https://github.com/repo/my-app', allForges)?.project).toBe('my-app');
    expect(visitOf('https://bitbucket.org/copilot/my-app', allForges)?.project).toBe('my-app');
  });
  it('ignore les autres sites et les pages du navigateur', () => {
    for (const address of ['https://banque.example/compte', 'chrome://settings', 'file:///home/ada/a.html', 'about:blank', '']) expect(read(address)).toBeNull();
  });
  it('ne garde jamais l’adresse, la recherche ou l’ancre', () => {
    const visit = visitOf('https://docs.example.com/prive/dossier?jeton=SECRET#ancre', SITES)!;
    const text = JSON.stringify(new Collector().record(visit, where, 1));
    for (const leak of ['prive', 'dossier', 'SECRET', 'ancre', 'http']) expect(text).not.toContain(leak);
  });
});

describe('rythme', () => {
  const visit = (project: string | null) => ({ site: 'github.com', project, category: 'browsing' as const });
  it('écrit au changement, puis toutes les 2 minutes', () => {
    const collector = new Collector();
    const kept = ([['a', 0], ['a', 60], ['a', 120], ['b', 130], ['b', 140], ['a', 150]] as const).filter(([project, time]) => collector.record(visit(project), where, time));
    expect(kept.map(([, time]) => time)).toEqual([0, 120, 130, 150]);
  });
  it('repart tout de suite après une pause', () => {
    const collector = new Collector();
    collector.record(visit('a'), where, 0);
    collector.reset();
    expect(collector.record(visit('a'), where, 5)).not.toBeNull();
  });
});

describe('file et envoi', () => {
  let close = async () => {};
  afterEach(() => close());
  const entry = (time: number): Entry => new Collector().record(visitOf('https://github.com/ada/boutique-api', SITES)!, where, time)!;
  it('garde les plus récents et écrit chaque changement', () => {
    let saved: readonly Entry[] = [];
    const queue = new Queue([], (entries) => { saved = entries; }, 2);
    for (const time of [1, 2, 3]) queue.add(entry(time));
    expect(saved.map((item) => item.beat.time)).toEqual([2, 3]);
    queue.remove(new Set([saved[0]!.beat.id]));
    expect(saved.map((item) => item.beat.time)).toEqual([3]);
  });
  it('envoie au serveur de test, qui compte le temps du projet', async () => {
    const api = createMockApi({ empty: true });
    const baseUrl: string = await api.listen();
    close = () => api.close();
    const client = new TickwiseClient({ baseUrl, apiKey: () => 'tw_test_demo' });
    const now = Date.now() / 1000;
    const queue = new Queue([entry(now - 100), entry(now)], () => {});
    const sender = new Sender({ queue, privacy: async () => DEFAULT_PRIVACY, send: (beats) => client.sendHeartbeats(beats) });
    await sender.flush();
    expect([sender.state, queue.size]).toEqual(['ok', 0]);
    const beats = [...api.state.heartbeats.values()] as { type: string; entity: string }[];
    expect(beats.map((beat) => [beat.type, beat.entity])).toEqual([['domain', 'github.com'], ['domain', 'github.com']]);
  });
  it('garde l’attente demandée par le serveur après un arrêt', async () => {
    const queue = new Queue([entry(1)], () => {});
    let calls = 0;
    const sender = new Sender({ queue, privacy: async () => DEFAULT_PRIVACY, send: async () => { calls += 1; throw new Error('non'); }, resume: { failures: 3, retryAt: Date.now() + 60_000 } });
    await sender.flush();
    expect(calls).toBe(0);
    await sender.flush(true);
    expect([calls, sender.backoff.failures]).toEqual([1, 1]);
  });
  it('exclut un projet avec les règles du compte', () => {
    expect(maskEntry(entry(1), { ...DEFAULT_PRIVACY, exclude: ['boutique'] })).toBeNull();
  });
});
