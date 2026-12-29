import { describe, expect, it } from 'vitest';
import {
  Account, addDays, applyRules, DEMO_NOW, DEMO_TODAY, demoBreakdown, demoDurations, demoFiles, demoProjects, demoSamples, demoSummary, demoTimeline, embedSvg, fromCents, invoiceLine, invoicePdf, invoiceTotals,
  previewRule, toCents, toCsv, type Embed, type Invoice, type Page, type Project, type RuleInput,
} from '../src/index.ts';

const open = () => new Account({
  now: () => Date.parse(DEMO_NOW), today: () => DEMO_TODAY, siteUrl: 'https://site.test', apiUrl: () => 'https://api.test', projects: demoProjects, files: demoFiles,
  summary: ({ from, to }, project) => demoSummary(from, to, project), breakdown: ({ from, to }, by, project) => demoBreakdown(from, to, by, project),
  timeline: ({ from, to }, interval) => demoTimeline(from, to, interval), durations: ({ to }) => demoDurations(to), samples: demoSamples,
}).fill();
const call = <T>(account: Account, method: string, path: string, body?: unknown) => account.handle(method, path, { body })!.value as T;

describe('règles', () => {
  const rule: RuleInput = { field: 'entity', operator: 'starts_with', value: 'app/', action: 'set', target_field: 'project', target_value: 'boutique' };
  it('changent la valeur, dans l’ordre, et peuvent exclure', () => {
    expect(applyRules([rule], { entity: 'app/a.php', project: 'x' })).toEqual({ entity: 'app/a.php', project: 'boutique' });
    expect(applyRules([{ ...rule, position: 1 }, { field: 'project', operator: 'equals', value: 'boutique', action: 'exclude', position: 2 }], { entity: 'app/a.php', project: 'x' })).toBeNull();
    expect(applyRules([{ ...rule, enabled: false }], { entity: 'app/a.php', project: 'x' })).toEqual({ entity: 'app/a.php', project: 'x' });
  });
  it('l’aperçu ignore ce qui a déjà la bonne valeur', () => {
    const sample = { entity: 'app/a.php', seconds: 60, heartbeats: 2 };
    expect(previewRule(rule, [{ ...sample, project: 'x' }, { ...sample, project: 'boutique' }, { ...sample, entity: 'src/b.ts', project: 'x' }])).toEqual({ matched_heartbeats: 2, seconds_affected: 60, samples: [{ entity: 'app/a.php', before: 'x', after: 'boutique' }] });
  });
  it('une expression invalide est refusée avec une explication', () => {
    expect(() => open().handle('POST', '/rules', { body: { ...rule, operator: 'regex', value: '(' } })).toThrow('expression régulière');
  });
});

describe('factures', () => {
  it('compte en centimes, sans erreur d’arrondi', () => {
    expect(toCents('45.5')).toBe(4550);
    expect(fromCents(5)).toBe('0.05');
    const lines = [invoiceLine('A', 3600 * 1.1, '33.33'), invoiceLine('B', 1234, '45')];
    expect(lines.map((line) => line.amount)).toEqual(['36.66', '15.30']);
    expect(invoiceTotals(lines, 20)).toEqual({ subtotal: '51.96', tax: '10.39', total: '62.35' });
  });
  it('suit brouillon, émise, payée, et ne se modifie plus après émission', () => {
    const account = open(), project = demoProjects()[1]!;
    const draft = call<Invoice>(account, 'POST', '/invoices', { client_name: 'Léa', currency: 'EUR', from: addDays(DEMO_TODAY, -6), to: DEMO_TODAY, project_ids: [project.id], hourly_rate: '45', tax_rate: 20 });
    expect(draft.number).toBeNull();
    expect(draft.lines[0]!.hours).toBeCloseTo(demoSummary(addDays(DEMO_TODAY, -6), DEMO_TODAY, project.id).totals.human_seconds / 3600, 2);
    const issued = call<Invoice>(account, 'POST', `/invoices/${draft.id}/issue`);
    expect(issued.number).toMatch(/^2026-\d{3}$/);
    expect(() => account.handle('PATCH', `/invoices/${draft.id}`, { body: { client_name: 'X' } })).toThrow('ne se modifie plus');
    expect(() => account.handle('DELETE', `/invoices/${draft.id}`)).toThrow('Annule-la');
    expect(call<Invoice>(account, 'PATCH', `/invoices/${draft.id}`, { status: 'paid' }).status).toBe('paid');
  });
  it('écrit un PDF dont la table des positions est juste', () => {
    const account = open(), invoice = call<Page<Invoice>>(account, 'GET', '/invoices').data[0]!;
    const file = new TextDecoder('latin1').decode(invoicePdf({ ...invoice, client_name: 'Café (Nord)', lines: Array.from({ length: 30 }, () => invoice.lines[0]!) }, { name: 'Démo', email: 'a@b.test' }));
    expect(file.startsWith('%PDF-1.4')).toBe(true);
    const offsets = [...file.slice(file.lastIndexOf('xref\n0')).matchAll(/^(\d{10}) 00000 n/gm)].map((match) => Number(match[1]));
    offsets.forEach((offset, index) => expect(file.slice(offset, offset + 8)).toContain(`${index + 1} 0 obj`.slice(0, 7)));
    expect(file).toContain('/Count 2');
    expect(file).toContain('Caf\\351 \\(Nord\\)');
  });
});

describe('partage', () => {
  it('rien n’est public au départ, puis chaque élément s’active seul', () => {
    const account = open();
    expect(() => account.publicProfile('demo')).toThrow();
    call(account, 'PATCH', '/me/public-profile', { enabled: true, show_languages: true });
    const profile = account.publicProfile('demo');
    expect(profile.languages).not.toBeNull();
    expect([profile.total_seconds, profile.projects, profile.ai]).toEqual([null, null, null]);
  });
  it('un badge supprimé ne répond plus', () => {
    const account = open(), embed = call<Embed>(account, 'POST', '/embeds', { kind: 'badge', range: 'last_7_days' });
    expect(account.handle('GET', `/public/embeds/${embed.token}.svg`)!.raw!.body).toContain('<svg');
    account.handle('DELETE', `/embeds/${embed.id}`);
    expect(() => account.handle('GET', `/public/embeds/${embed.token}.svg`)).toThrow();
  });
  it('une image n’exécute jamais un nom de projet', () => {
    expect(embedSvg('projects', { total: 60, range: 'x', points: [], items: [{ label: '<script>"', human_seconds: 60 }] })).not.toContain('<script');
  });
  it('un export CSV neutralise les formules', () => {
    expect(toCsv([{ nom: '=1+1', temps: -5, note: 'a,b' }])).toBe('nom,temps,note\r\n\'=1+1,-5,"a,b"');
  });
});

describe('compte', () => {
  it('fusionner deux projets garde le total', () => {
    const account = open(), [first, second] = demoProjects() as [Project, Project];
    account.handle('POST', `/projects/${first.id}/merge`, { body: { source_project_id: second.id } });
    const list = account.dress(demoProjects());
    expect(list).toHaveLength(3);
    expect(list[0]!.totals.human_seconds).toBe(first.totals.human_seconds + second.totals.human_seconds);
  });
  it('une clé révoquée n’ouvre plus rien', () => {
    const account = open(), { secret, key } = call<{ secret: string; key: { id: string } }>(account, 'POST', '/api-keys', { name: 'CI', scopes: ['stats:read'] });
    expect(account.hasSecret(secret)).toBe(true);
    account.handle('DELETE', `/api-keys/${key.id}`);
    expect(account.hasSecret(secret)).toBe(false);
  });
  it('un membre ne change pas les rôles', () => {
    const account = open();
    account.seedTeam({ id: 't', name: 'A', slug: 'a', role: 'member', members: 2, created_at: DEMO_NOW }, ['Noah'], [], { monthly_limit_usd: 10, alert_thresholds: [80] });
    expect(() => account.handle('PATCH', `/teams/t/members/${account.teams[0]!.members[1]!.user_id}`, { body: { role: 'admin' } })).toThrow('rôle');
  });
  it('les réunions restent à part du temps de code', () => {
    const account = open(), before = demoSummary(DEMO_TODAY, DEMO_TODAY).totals.human_seconds;
    const spans = call<Page<{ source: string; seconds: number }>>(account, 'GET', '/external-durations');
    expect(spans.data.length).toBeGreaterThan(0);
    expect(demoDurations(DEMO_TODAY).filter((span) => span.source === 'human').reduce((sum, span) => sum + span.seconds, 0)).toBe(before);
  });
});

describe('journées d’exemple', () => {
  it('chaque jour, le journal et les quarts d’heure donnent le même total', () => {
    for (let ago = 0; ago < 30; ago += 1) {
      const day = addDays(DEMO_TODAY, -ago), total = demoSummary(day, day).totals;
      const points = demoTimeline(day, day, '15m').points;
      expect(points.reduce((sum, point) => sum + point.human_seconds, 0), day).toBe(total.human_seconds);
      expect(Math.max(...points.map((point) => Math.max(point.human_seconds, point.agent_seconds)))).toBeLessThanOrEqual(900);
      expect(demoDurations(day).filter((span) => span.source === 'human').reduce((sum, span) => sum + span.seconds, 0), day).toBe(total.human_seconds);
    }
  });
});
