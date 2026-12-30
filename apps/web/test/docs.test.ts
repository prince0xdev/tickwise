import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { type Block, type Heading, plain, readDoc, readRootFile, readStatus, roadmapProgress } from '../lib/doc-text';
import { DOC_PAGES } from '../lib/docs-nav';
import { liveActivity, liveFile, readActivity } from '../lib/live';
import { SETTINGS } from '../lib/settings-nav';
import { requestFor, type Terminal } from '../lib/terminals';
import { FRENCH } from '../lib/french';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), FOLDER = `${ROOT}content/docs`;
const page = (language: string, id: string) => readDoc(readFileSync(`${FOLDER}/${language}/${id}.md`, 'utf8'));
const shape = (block: Block) => (block.kind === 'list' ? `${block.kind} ${block.ordered} ${block.items.length}` : block.kind === 'table' ? `table ${block.rows.map((row) => row.length).join()}` : block.kind === 'code' ? block.text : block.kind);

describe('the documentation’s text', () => {
  it('reads each kind of block', () => {
    expect(readDoc('# Title\n\nA line\nthat goes on.\n\n## A «big» step\n\n1. One\n2. Two\n   and more\n\n> Careful\n> here.\n\n| A | B |\n| --- | --- |\n| 1 | `x` |\n\n```bash\na\n\n# b\n```\n\n![Alt](/i.webp)')).toEqual([
      { kind: 'title', text: 'Title' }, { kind: 'text', text: 'A line that goes on.' }, { kind: 'heading', text: 'A «big» step', id: 'a-big-step', level: 2 },
      { kind: 'list', ordered: true, items: ['One', 'Two and more'] }, { kind: 'note', text: 'Careful here.' }, { kind: 'table', head: ['A', 'B'], rows: [['1', '`x`']] },
      { kind: 'code', language: 'bash', text: 'a\n\n# b' }, { kind: 'image', alt: 'Alt', src: '/i.webp' },
    ]);
    expect(plain('**Read** [the `API`](/docs/api)')).toBe('Read the API');
    expect(() => readDoc('```bash\nnever closed')).toThrow('never closed');
  });
});

describe('the documentation’s pages', () => {
  it('are all in the menu', () => {
    for (const language of ['en', 'fr']) expect(readdirSync(`${FOLDER}/${language}`).sort()).toEqual(DOC_PAGES.map(({ id }) => `${id}.md`).sort());
  });
  it.each(DOC_PAGES)('$id says the same thing in English and in French', ({ id }) => {
    const english = page('en', id), ids = english.filter((block): block is Heading => block.kind === 'heading').map((block) => block.id);
    expect(page('fr', id).map(shape)).toEqual(english.map(shape));
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('only link to pages and pictures that exist', () => {
    for (const language of ['en', 'fr']) for (const { id } of DOC_PAGES) {
      const text = readFileSync(`${FOLDER}/${language}/${id}.md`, 'utf8');
      for (const [, target] of text.matchAll(/\]\((\/[^)]+)\)/g)) expect(target!.startsWith('/images/') ? existsSync(`${ROOT}public${target}`) : DOC_PAGES.some(({ href }) => href === target), `${language}/${id}: ${target}`).toBe(true);
      for (const [, file] of text.matchAll(/tickwise\/blob\/main\/([^)#]+)/g)) expect(existsSync(`${ROOT}../../${file}`), `${language}/${id}: ${file}`).toBe(true);
    }
  });
  it('name the settings as the website does', () => {
    const labels = SETTINGS.map(({ label }) => label);
    const named = DOC_PAGES.flatMap(({ id }) => [...readFileSync(`${FOLDER}/en/${id}.md`, 'utf8').matchAll(/Settings, "([^"]+)"/g)].map((match) => match[1]!));
    const translated = DOC_PAGES.flatMap(({ id }) => [...readFileSync(`${FOLDER}/fr/${id}.md`, 'utf8').matchAll(/Réglages, « ([^»]+) »/g)].map((match) => match[1]!));
    expect(named.length).toBeGreaterThan(4);
    expect(named.filter((name) => !labels.includes(name))).toEqual([]);
    expect(translated).toEqual(named.map((name) => FRENCH[name]));
  });
});

describe('the roadmap and the changelog', () => {
  const root = (file: string) => readRootFile(readFileSync(`${ROOT}../../${file}`, 'utf8'));
  it('have the same status in English and in French', () => {
    const english = roadmapProgress(root('ROADMAP.md')), french = roadmapProgress(root('ROADMAP.fr.md'));
    expect(english.length).toBeGreaterThan(4);
    expect(french.map(({ statuses }) => statuses)).toEqual(english.map(({ statuses }) => statuses));
    expect(root('ROADMAP.fr.md').map(({ kind }) => kind)).toEqual(root('ROADMAP.md').map(({ kind }) => kind));
  });
  it('are read as the website shows them', () => {
    expect(readStatus('🟡 Tried on Linux')).toEqual({ status: 'waiting', note: 'Tried on Linux' });
    expect(readStatus('Yes')).toBeNull();
    expect(readRootFile('# T\n\nIntro\n\n## V1\n\n[a](docs/a.md) [b](https://b.test)')).toEqual([{ kind: 'heading', text: 'V1', id: 'v1', level: 2 }, { kind: 'text', text: '[a](https://github.com/prince0xdev/tickwise/blob/main/docs/a.md) [b](https://b.test)' }]);
    const [first, ...rest] = root('CHANGELOG.md'), day = rest.find(({ kind }) => kind === 'heading');
    expect(first).toMatchObject({ kind: 'heading', level: 2 });
    expect(day).toMatchObject({ kind: 'heading', level: 3, text: expect.stringMatching(/^\d+ [A-Z][a-z]+ 20\d\d$/) });
  });
});

describe('the progress read live from GitHub', () => {
  const pull = { number: 1, title: 'A', html_url: 'https://elsewhere.test', created_at: '2026-12-29T10:00:00Z', merged_at: null, state: 'open', author_association: 'OWNER', user: { login: 'prince0xdev' } };
  it('sorts what is open and what is merged, without strangers', () => {
    const { open, merged } = readActivity([pull, { ...pull, number: 2, author_association: 'NONE' }, { ...pull, number: 3, state: 'closed' }, { ...pull, number: 4, state: 'closed', merged_at: '2026-12-30T10:00:00Z' }, { ...pull, number: 5, state: 'closed', merged_at: '2026-12-30T11:00:00Z', author_association: 'CONTRIBUTOR' }]);
    expect(open).toEqual([{ number: 1, title: 'A', url: 'https://github.com/prince0xdev/tickwise/pull/1', author: 'prince0xdev', date: pull.created_at }]);
    expect(merged.map(({ number }) => number)).toEqual([5, 4]);
  });
  it('gives nothing when GitHub refuses or doesn’t answer', async () => {
    vi.stubGlobal('fetch', async () => new Response('limit', { status: 403 }));
    expect([await liveFile('ROADMAP.md'), await liveActivity()]).toEqual([null, null]);
    vi.stubGlobal('fetch', async () => { throw new Error('offline'); });
    expect([await liveFile('ROADMAP.md'), await liveActivity()]).toEqual([null, null]);
    vi.unstubAllGlobals();
  });
});

describe('the commands to paste', () => {
  const codes = DOC_PAGES.flatMap(({ id }) => page('en', id).flatMap((block) => (block.kind === 'code' ? [block] : [])));
  const requests = codes.filter(({ language }) => language === 'http').map(({ text }) => text), VALUES = { uuid: '3f2b8c1e-0000-4000-8000-000000000001', now: 1_800_000_000 };
  it('use nothing that only one terminal understands', () => {
    const commands = codes.filter(({ language }) => language === 'bash');
    expect(commands.length).toBeGreaterThan(4);
    // Continued lines, substitutions, quotes, chains, comments and variables set in front.
    for (const { text } of commands) expect(text).not.toMatch(/\\$|\$|['"`#;|]|&&|\bcurl\b|^[A-Z_]+=/m);
  });
  it('send the same request from each terminal', () => {
    expect(requests.length).toBe(4);
    for (const source of requests) {
      const sent = (['unix', 'powershell', 'cmd'] as Terminal[]).map((terminal) => {
        const text = requestFor(terminal, source, VALUES);
        if (terminal !== 'unix') expect(text).not.toContain('\n');
        const body = terminal === 'cmd' ? / -d "(.*)" "http/.exec(text)?.[1]?.replaceAll('\\"', '"') : /(?:-d|-Body) '([^']*)'/.exec(text)?.[1];
        return { url: /"(http[^"]+)"/.exec(text)![1], body: body && JSON.parse(body) };
      });
      expect(sent[1]).toEqual(sent[0]);
      expect(sent[2]).toEqual(sent[0]);
    }
    expect(requestFor('powershell', 'GET /api/v1/stats/today', VALUES)).toBe('Invoke-RestMethod -Headers @{ "X-API-Key" = "tw_test_demo" } -Uri "http://127.0.0.1:8000/api/v1/stats/today" | ConvertTo-Json -Depth 10');
  });
  it('refuse a character a terminal would change', () => {
    expect(() => requestFor('cmd', 'POST /x\n\n{"a": "100%"}', VALUES)).toThrow();
  });
});
