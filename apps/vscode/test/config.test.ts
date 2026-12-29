import { mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { inspect, link, readSettings, settingsPath, unlink } from '../src/claude-settings.ts';
import { addExport, codexPath, inspectCodex, linkCodex, removeExport, unlinkCodex } from '../src/codex-settings.ts';
import { approvalUrl, isInsecure, normalizeServer } from '@tickwise/core';
import { cleanLayout, parseMessage, WIDGETS } from '../src/view.ts';
import { page } from '../src/webview/page.ts';

describe('adresse du serveur', () => {
  it('nettoie ce qui est saisi', () => {
    expect(normalizeServer(' tick.example.com/ ')).toBe('https://tick.example.com');
    expect(normalizeServer('http://localhost:8000/api/v1')).toBe('http://localhost:8000');
    expect(['', 'https://', 'https://ada:mdp@x.fr'].map(normalizeServer)).toEqual([null, null, null]);
  });
  it('signale une adresse non chiffrée hors du poste', () => {
    expect(['http://192.168.1.4', 'http://localhost:8000', 'https://x.fr'].map(isInsecure)).toEqual([true, false, false]);
  });
  it('n’ouvre que des pages web', () => {
    expect(approvalUrl('https://x.fr/appareil', 'ABCD-1234')).toBe('https://x.fr/appareil?code=ABCD-1234');
    expect(() => approvalUrl('file:///etc/passwd', 'A')).toThrow();
  });
});

describe('réglages de Claude Code', () => {
  const file = () => join(mkdtempSync(join(tmpdir(), 'tickwise-cc-')), '.claude', 'settings.json');
  it('relie, garde le reste du fichier, puis délie proprement', async () => {
    const path = file(), before = { model: 'x', env: { MON_OPTION: '1' }, hooks: { Stop: [] } };
    mkdirSync(join(path, '..')); writeFileSync(path, JSON.stringify(before));
    await link(path, 'https://x.fr', 'tw_cle');
    const after = JSON.parse(readFileSync(path, 'utf8'));
    expect(after).toMatchObject({ model: 'x', hooks: { Stop: [] }, env: { MON_OPTION: '1', OTEL_EXPORTER_OTLP_METRICS_ENDPOINT: 'https://x.fr/api/v1/otlp/v1/metrics', OTEL_EXPORTER_OTLP_HEADERS: 'X-API-Key=tw_cle' } });
    expect(Object.keys(after.env).some((name) => name.startsWith('OTEL_LOG_'))).toBe(false);
    expect(statSync(path).mode & 0o777).toBe(0o600);
    expect(inspect(await readSettings(path), 'https://x.fr').linked).toBe(true);
    await unlink(path);
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual(before);
  });
  it('crée le fichier, et ne touche pas un fichier illisible', async () => {
    const path = file();
    await link(path, 'https://x.fr', 'k');
    expect((await readSettings(path)).env?.CLAUDE_CODE_ENABLE_TELEMETRY).toBe('1');
    writeFileSync(path, '{ cassé');
    await expect(link(path, 'https://x.fr', 'k')).rejects.toThrow();
    expect(readFileSync(path, 'utf8')).toBe('{ cassé');
  });
  it('signale un autre export et l’envoi de contenu', () => {
    expect(inspect({ env: { OTEL_EXPORTER_OTLP_ENDPOINT: 'https://autre', OTEL_LOG_USER_PROMPTS: '1' } }, 'https://x.fr')).toEqual({ linked: false, otherEndpoint: 'https://autre', sendsContent: ['OTEL_LOG_USER_PROMPTS'] });
  });
  it('suit CLAUDE_CONFIG_DIR', () => expect(settingsPath({ CLAUDE_CONFIG_DIR: '/c' })).toBe(join('/c', 'settings.json')));
});

describe('réglages de Codex', () => {
  const server = 'https://x.fr';
  const CONFIG = '# mes réglages\nmodel = "gpt-5.5" # rapide\n\n[mcp_servers.docs]\ncommand = "docs"\n';
  it('ne relie que les mesures, jamais les journaux', () => {
    const after = addExport(CONFIG, server, 'tw_"cle');
    expect(after).toContain('metrics_exporter = { otlp-http = { endpoint = "https://x.fr/api/v1/otlp/v1/metrics", protocol = "json", headers = { "X-API-Key" = "tw_\\"cle" } } }');
    expect(after).not.toMatch(/^\s*(exporter|trace_exporter|log_user_prompt)/m);
    expect(after.startsWith(CONFIG)).toBe(true);
    expect(inspectCodex(after, server)).toEqual({ linked: true, ours: true, other: null, sendsContent: false });
    expect(removeExport(after)).toBe(CONFIG);
  });
  it('complète une table otel et remplace son ancien bloc', () => {
    const own = `${CONFIG}[otel]\nenvironment = "dev"\n\n[otel.resource_attributes]\nequipe = "a"\n`;
    const twice = addExport(addExport(own, 'https://vieux.fr', 'a'), server, 'b');
    expect(twice.match(/metrics_exporter/g)).toHaveLength(1);
    expect(inspectCodex(twice, server).linked).toBe(true);
    expect(inspectCodex(twice, 'https://autre.fr')).toMatchObject({ linked: false, ours: true });
    expect(removeExport(twice)).toBe(own);
  });
  it('garde les fins de ligne de Windows', () => {
    const windows = CONFIG.replaceAll('\n', '\r\n');
    expect(removeExport(addExport(windows, server, 'k'))).toBe(windows);
  });
  it('refuse plutôt que d’abîmer', () => {
    for (const text of ['[otel]\nmetrics_exporter = "none"\n', 'otel = { environment = "dev" }\n', 'cassé = \n', 'note = \"\"\"\n[otel]\n\"\"\"\n']) expect(() => addExport(text, server, 'k'), text).toThrow();
    // Une option ajoutée à la main sous notre bloc changerait de table si on le retirait.
    expect(() => removeExport(`${addExport(CONFIG, server, 'k')}environment = "dev"\n`)).toThrow();
    expect(inspectCodex('[otel]\nmetrics_exporter = { otlp-grpc = { endpoint = "https://autre" } }\nexporter = { otlp-http = { endpoint = "https://x.fr/api/v1/otlp/v1/logs" } }\n', server)).toEqual({ linked: false, ours: false, other: 'https://autre', sendsContent: true });
  });
  it('crée le fichier, lisible par la personne seule', async () => {
    const path = join(mkdtempSync(join(tmpdir(), 'tickwise-codex-')), '.codex', 'config.toml');
    await linkCodex(path, server, 'k');
    expect(statSync(path).mode & 0o777).toBe(0o600);
    await unlinkCodex(path);
    expect(readFileSync(path, 'utf8')).toBe('');
    expect(codexPath({ CODEX_HOME: '/c' })).toBe(join('/c', 'config.toml'));
  });
});

describe('webview', () => {
  it('répare un rangement abîmé', () => {
    expect(cleanLayout({ order: ['goals', 'goals', 'pirate'], hidden: 'x' })).toEqual({ order: ['goals', ...WIDGETS.filter((id) => id !== 'goals')], hidden: [], collapsed: [] });
    expect(cleanLayout(null).order).toEqual([...WIDGETS]);
  });
  it('jette les messages inattendus', () => {
    expect(parseMessage({ type: 'command', command: 'workbench.action.quit' })).toBeNull();
    expect(parseMessage({ type: 'report', days: 7, project: '../../x' })).toEqual({ type: 'report', days: 7, project: null });
    for (const command of ['open', 'project', 'journal']) expect(parseMessage({ type: 'command', command })).toEqual({ type: 'command', command });
    expect(parseMessage(null)).toBeNull();
  });
  it('interdit tout ce qui n’est pas prévu dans la page', () => {
    const html = page({ script: 's.js', style: 's.css', source: 'vscode-webview:', full: false });
    const nonce = /nonce-([\w-]+)'/.exec(html)![1];
    expect(html).toContain("default-src 'none'");
    expect(html).not.toContain('unsafe-inline');
    expect(html).toContain(`<script nonce="${nonce}"`);
    expect(page({ script: '', style: '', source: '', full: true })).not.toContain(nonce);
  });
});
