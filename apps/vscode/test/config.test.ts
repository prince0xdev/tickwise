import { mkdirSync, mkdtempSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { startedIn } from '../src/claude-sessions.ts';
import { inspect, link, readSettings, settingsPath, unlink } from '../src/claude-settings.ts';
import { addExport, codexPath, inspectCodex, linkCodex, removeExport, unlinkCodex } from '../src/codex-settings.ts';
import { approvalUrl, isInsecure, normalizeServer } from '@tickwise/core';
import { cleanLayout, parseMessage, WIDGETS } from '../src/view.ts';
import { page } from '../src/webview/page.ts';

describe('server address', () => {
  it('cleans up what is typed', () => {
    expect(normalizeServer(' tick.example.com/ ')).toBe('https://tick.example.com');
    expect(normalizeServer('http://localhost:8000/api/v1')).toBe('http://localhost:8000');
    expect(['', 'https://', 'https://ada:mdp@x.fr'].map(normalizeServer)).toEqual([null, null, null]);
  });
  it('reports an unencrypted address outside the computer', () => {
    expect(['http://192.168.1.4', 'http://localhost:8000', 'https://x.fr'].map(isInsecure)).toEqual([true, false, false]);
  });
  it('only opens web pages', () => {
    expect(approvalUrl('https://x.fr/device', 'ABCD-1234')).toBe('https://x.fr/device?code=ABCD-1234');
    expect(() => approvalUrl('file:///etc/passwd', 'A')).toThrow();
  });
});

describe('Claude Code settings', () => {
  const file = () => join(mkdtempSync(join(tmpdir(), 'tickwise-cc-')), '.claude', 'settings.json');
  it('links, keeps the rest of the file, then unlinks cleanly', async () => {
    const path = file(), before = { model: 'x', env: { MON_OPTION: '1' }, hooks: { Stop: [] } };
    mkdirSync(join(path, '..')); writeFileSync(path, JSON.stringify(before));
    await link(path, 'https://x.fr', 'tw_cle');
    const after = JSON.parse(readFileSync(path, 'utf8'));
    expect(after).toMatchObject({ model: 'x', hooks: { Stop: [] }, env: { MON_OPTION: '1', OTEL_EXPORTER_OTLP_METRICS_ENDPOINT: 'https://x.fr/api/v1/otlp/v1/metrics', OTEL_EXPORTER_OTLP_METRICS_HEADERS: 'X-API-Key=tw_cle' } });
    // No logs, and the key only goes with the measurements.
    expect(Object.keys(after.env).filter((name) => /_LOG/.test(name) || name === 'OTEL_EXPORTER_OTLP_HEADERS')).toEqual([]);
    expect(statSync(path).mode & 0o777).toBe(0o600);
    expect(inspect(await readSettings(path), 'https://x.fr').linked).toBe(true);
    await unlink(path);
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual(before);
  });
  it('creates the file, and leaves an unreadable file alone', async () => {
    const path = file();
    await link(path, 'https://x.fr', 'k');
    expect((await readSettings(path)).env?.CLAUDE_CODE_ENABLE_TELEMETRY).toBe('1');
    writeFileSync(path, '{ cassé');
    await expect(link(path, 'https://x.fr', 'k')).rejects.toThrow();
    expect(readFileSync(path, 'utf8')).toBe('{ cassé');
  });
  it('reports another export', () => {
    expect(inspect({ env: { OTEL_EXPORTER_OTLP_ENDPOINT: 'https://autre' } }, 'https://x.fr')).toEqual({ linked: false, otherEndpoint: 'https://autre' });
  });
  it('removes the logs linked by the first version, but not the person’s own', async () => {
    const path = file(), old = { OTEL_LOGS_EXPORTER: 'otlp', OTEL_EXPORTER_OTLP_PROTOCOL: 'http/json', OTEL_EXPORTER_OTLP_HEADERS: 'X-API-Key=tw_old' };
    mkdirSync(join(path, '..'));
    writeFileSync(path, JSON.stringify({ env: { ...old, OTEL_EXPORTER_OTLP_LOGS_ENDPOINT: 'https://x.fr/api/v1/otlp/v1/logs' } }));
    await link(path, 'https://x.fr', 'tw_new');
    expect(readFileSync(path, 'utf8')).not.toMatch(/tw_old|LOGS/);
    const own = { env: { ...old, OTEL_EXPORTER_OTLP_LOGS_ENDPOINT: 'https://mine.example/v1/logs' } };
    writeFileSync(path, JSON.stringify(own));
    await link(path, 'https://x.fr', 'tw_new'); await unlink(path);
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual(own);
  });
  it('finds the folder of a session by the name of its file, without opening it', () => {
    const base = mkdtempSync(join(tmpdir(), 'tickwise-sessions-')), id = '62308061-b350-4b5f-9140-0017b30379f7';
    const project = join(base, 'my_app.v2 été'), env = { CLAUDE_CONFIG_DIR: join(base, 'config') };
    const names = join(base, 'config', 'projects', realpathSync(base).replaceAll(/[^a-zA-Z0-9]/g, '-') + '-my-app-v2--t-');
    mkdirSync(project); mkdirSync(names, { recursive: true });
    writeFileSync(join(names, `${id}.jsonl`), 'SECRET', { mode: 0o000 });
    expect(startedIn(project, id, env)).toBe(true);
    expect(startedIn(base, id, env)).toBe(false);
    expect(startedIn(project, id.replace('6', '7'), env)).toBe(false);
    expect(startedIn(project, `../${names.split(/[\\/]/).pop()}/${id}`, env)).toBe(false);
  });
  it('suit CLAUDE_CONFIG_DIR', () => expect(settingsPath({ CLAUDE_CONFIG_DIR: '/c' })).toBe(join('/c', 'settings.json')));
});

describe('Codex settings', () => {
  const server = 'https://x.fr';
  const CONFIG = '# mes réglages\nmodel = "gpt-5.5" # rapide\n\n[mcp_servers.docs]\ncommand = "docs"\n';
  it('only links the measurements, never the logs', () => {
    const after = addExport(CONFIG, server, 'tw_"cle');
    expect(after).toContain('metrics_exporter = { otlp-http = { endpoint = "https://x.fr/api/v1/otlp/v1/metrics", protocol = "json", headers = { "X-API-Key" = "tw_\\"cle" } } }');
    expect(after).not.toMatch(/^\s*(exporter|trace_exporter|log_user_prompt)/m);
    expect(after.startsWith(CONFIG)).toBe(true);
    expect(inspectCodex(after, server)).toEqual({ linked: true, ours: true, other: null, sendsContent: false });
    expect(removeExport(after)).toBe(CONFIG);
  });
  it('completes an otel table and replaces its old block', () => {
    const own = `${CONFIG}[otel]\nenvironment = "dev"\n\n[otel.resource_attributes]\nequipe = "a"\n`;
    const twice = addExport(addExport(own, 'https://vieux.fr', 'a'), server, 'b');
    expect(twice.match(/metrics_exporter/g)).toHaveLength(1);
    expect(inspectCodex(twice, server).linked).toBe(true);
    expect(inspectCodex(twice, 'https://autre.fr')).toMatchObject({ linked: false, ours: true });
    expect(removeExport(twice)).toBe(own);
  });
  it('keeps Windows line endings', () => {
    const windows = CONFIG.replaceAll('\n', '\r\n');
    expect(removeExport(addExport(windows, server, 'k'))).toBe(windows);
  });
  it('refuses rather than damaging the file', () => {
    for (const text of ['[otel]\nmetrics_exporter = "none"\n', 'otel = { environment = "dev" }\n', 'cassé = \n', 'note = \"\"\"\n[otel]\n\"\"\"\n']) expect(() => addExport(text, server, 'k'), text).toThrow();
    // An option added by hand under our block would change table if we removed it.
    expect(() => removeExport(`${addExport(CONFIG, server, 'k')}environment = "dev"\n`)).toThrow();
    expect(inspectCodex('[otel]\nmetrics_exporter = { otlp-grpc = { endpoint = "https://autre" } }\nexporter = { otlp-http = { endpoint = "https://x.fr/api/v1/otlp/v1/logs" } }\n', server)).toEqual({ linked: false, ours: false, other: 'https://autre', sendsContent: true });
  });
  it('creates the file, readable by the person only', async () => {
    const path = join(mkdtempSync(join(tmpdir(), 'tickwise-codex-')), '.codex', 'config.toml');
    await linkCodex(path, server, 'k');
    expect(statSync(path).mode & 0o777).toBe(0o600);
    await unlinkCodex(path);
    expect(readFileSync(path, 'utf8')).toBe('');
    expect(codexPath({ CODEX_HOME: '/c' })).toBe(join('/c', 'config.toml'));
  });
});

describe('webview', () => {
  it('repairs a damaged layout', () => {
    expect(cleanLayout({ order: ['goals', 'goals', 'pirate'], hidden: 'x' })).toEqual({ order: ['goals', ...WIDGETS.filter((id) => id !== 'goals')], hidden: [], collapsed: [] });
    expect(cleanLayout(null).order).toEqual([...WIDGETS]);
  });
  it('drops unexpected messages', () => {
    expect(parseMessage({ type: 'command', command: 'workbench.action.quit' })).toBeNull();
    expect(parseMessage({ type: 'report', days: 7, project: '../../x' })).toEqual({ type: 'report', days: 7, project: null });
    for (const command of ['open', 'project', 'journal']) expect(parseMessage({ type: 'command', command })).toEqual({ type: 'command', command });
    expect(parseMessage(null)).toBeNull();
  });
  it('forbids everything the page doesn’t expect', () => {
    const html = page({ script: 's.js', style: 's.css', source: 'vscode-webview:', full: false });
    const nonce = /nonce-([\w-]+)'/.exec(html)![1];
    expect(html).toContain("default-src 'none'");
    expect(html).not.toContain('unsafe-inline');
    expect(html).toContain(`<script nonce="${nonce}"`);
    expect(page({ script: '', style: '', source: '', full: true })).not.toContain(nonce);
  });
});
