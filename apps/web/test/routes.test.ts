import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SETTINGS } from '../lib/settings-nav';

const ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const filesIn = (folder: string): string[] => readdirSync(join(ROOT, folder), { withFileTypes: true }).flatMap((item) => (item.isDirectory() ? filesIn(`${folder}/${item.name}`) : /\.(tsx?|mjs|kt)$/.test(item.name) ? [`${folder}/${item.name}`] : []));
const pages = filesIn('apps/web/app').filter((file) => file.endsWith('/page.tsx')).map((file) => file.slice('apps/web/app'.length, -'/page.tsx'.length) || '/');
const known = (address: string) => {
  const parts = address.split('/');
  if (address.startsWith('/app/settings/') && !/^\W/.test(parts[3]!)) return SETTINGS.some((item) => item.id === parts[3]);
  return pages.some((page) => { const names = page.split('/'); return names.length === parts.length && names.every((name, index) => name === parts[index] || (name.startsWith('[') && parts[index] !== '')); });
};

describe('the addresses of the site', () => {
  it('are all in English', () => {
    const names = new Set([...pages.flatMap((page) => page.split('/')), ...SETTINGS.map((item) => item.id)]);
    expect([...names].filter((name) => name && !name.startsWith('[')).sort()).toEqual(['access', 'account', 'agents', 'analysis', 'app', 'apps', 'assistant', 'authorize', 'corrections', 'data', 'developers', 'device', 'docs', 'goals', 'integrations', 'invoices', 'journal', 'leaderboards', 'password', 'privacy', 'profile', 'projects', 'reports', 'settings', 'sign-in', 'sign-up', 'team', 'time', 'u', 'unsubscribe', 'verify-email']);
  });
  it('have a page behind each link, from the site, the extensions and the test server', () => {
    const found = ['apps/web/components', 'apps/web/lib', 'apps/web/app', 'apps/web/e2e', 'packages/core/src', 'apps/vscode/src', 'apps/browser/src', 'apps/neovim/src', 'apps/jetbrains/src/main', 'tools']
      .flatMap((folder) => filesIn(folder)).flatMap((file) => [...readFileSync(join(ROOT, file), 'utf8').matchAll(/(?:['"`]|\$\{(?:host\.)?siteUrl\})(\/(?:app|docs|authorize|sign-in|sign-up|password|device|verify-email|unsubscribe)(?:\/[^'"`?#\s,)]*)?)(?=['"`?#])/g)].map((match) => [file, match[1]!.replace(/\$\{?[^/]*$/, '$id')] as const));
    expect(found.length).toBeGreaterThan(60);
    expect(found.filter(([, address]) => !known(address))).toEqual([]);
  });
  it('name their parameters in English', () => {
    const names = filesIn('apps/web/components').concat(filesIn('apps/web/lib'), filesIn('packages/core/src'), filesIn('tools')).flatMap((file) => [...readFileSync(join(ROOT, file), 'utf8').matchAll(/(?<=[a-z}\]])\?([a-z]+)=/g)].map((match) => match[1]!));
    expect(names.length).toBeGreaterThan(8);
    expect([...new Set(names)].sort()).toEqual(['code', 'connected', 'day', 'error', 'for', 'next', 'project', 'request', 'start', 'state', 'team', 'theme', 'token', 'view']);
  });
  it('gives each dynamic page the parameter of its folder', () => {
    for (const file of filesIn('apps/web/app').filter((name) => /\[\w+\]\/page\.tsx$/.test(name))) expect(readFileSync(join(ROOT, file), 'utf8'), file).toMatch(new RegExp(`params: Promise<\\{ ${/\[(\w+)\]\/page/.exec(file)![1]}`));
  });
  it('keeps the page shown offline', () => {
    const page = /PAGE = '(.+)'/.exec(readFileSync(join(ROOT, 'apps/web/public/sw.js'), 'utf8'))![1]!;
    expect(existsSync(join(ROOT, 'apps/web/public', page))).toBe(true);
  });
});
