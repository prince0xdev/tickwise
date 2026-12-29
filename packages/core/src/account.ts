/**
 * Un compte simulé en mémoire : clés, exports, règles, partage, factures…
 * Le site en démonstration et le serveur de test l'utilisent tous les deux, avec les routes du contrat.
 * Le vrai serveur ne s'en sert pas.
 */
import { words, t } from './locale.ts';
import { ApiError, type Period } from './client.ts';
import { addDays } from './format.ts';
import { fromCents, invoiceLine, invoicePdf, invoiceTotals, isAmount, needsFonts, toCents } from './invoice.ts';
import type { InvoiceFonts } from './pdf-font.ts';
import { nextPosition, previewRule, ruleProblem, type RuleSample } from './rules.ts';
import { buildDailySummary, buildReport, embedSvg, type EmbedTheme } from './share.ts';
import type {
  ApiKey, AssistantProvider, Breakdown, BreakdownItem, Commit, Conversation, Delivery, Dimension, Embed, EmbedRange, Evidence, Export, ExternalDuration, Grant, Integration,
  IntegrationProvider, Interval, Invoice, InvoiceLine, Job, Leaderboard, Machine, Member, Message, ModelPrice, OauthApp, Page, ProfileSettings, Project, ProjectFile, PublicProfile,
  PullRequest, RankEntry, ReportFrequency, ReportSettings, Role, Rule, RuleInput, Summary, Team, TeamDashboard, TeamInvite, Timeline, TimeSpan, User, Webhook, WebhookEvent,
} from './types.ts';

/** Les mesures dont le compte a besoin. Chaque hôte donne les siennes. */
export interface AccountHost {
  /** Heure du compte, en millisecondes. */
  now(): number;
  today(): string;
  siteUrl: string;
  apiUrl(): string;
  projects(): Project[];
  files(projectId: string): ProjectFile[];
  summary(period: Period, projectId?: string): Summary;
  breakdown(period: Period, by: Dimension, projectId?: string): Breakdown;
  timeline(period: Period, interval: Interval): Timeline;
  durations(period: Period): TimeSpan[];
  samples(): RuleSample[];
  /** Applique les règles à l'historique. Sans elle, rien ne change. */
  applyRules?(rules: Rule[], from?: string, to?: string): void;
  importFile?(bytes: Uint8Array): void;
  deletePeriod?(period: Period): number;
  /** Lignes d'un export « signes d'activité ». */
  heartbeats?(period: Period): Record<string, unknown>[];
  /** Polices des factures, lues seulement si un nom en a besoin. */
  fonts?(): Promise<InvoiceFonts>;
}

export interface AccountRequest { query?: URLSearchParams; body?: unknown; raw?: Uint8Array }
/** `raw` : un fichier (PDF, image) au lieu d'un JSON. */
export interface AccountReply { status: number; value?: unknown; raw?: { type: string; body: string | Uint8Array<ArrayBuffer> | Promise<Uint8Array<ArrayBuffer>>; name?: string } }
type Body = Record<string, unknown>;
interface Call { id: string; sub: string; query: URLSearchParams; body: Body; raw?: Uint8Array }
type Handler = (call: Call) => unknown;

const DAY = 86_400_000;
export const DEMO_USER: User = words({ id: '0193f0a2-0000-7000-8000-0000000000aa', username: 'demo', email: 'demo@tickwise.test', name: 'Démo', avatar_url: null, email_verified: true, created_at: '2026-10-04T08:12:00Z' });
export const SCOPES = [
  'heartbeats:write', 'heartbeats:read', 'stats:read', 'projects:read', 'projects:write', 'ai:read', 'ai:write', 'goals:read', 'goals:write', 'rules:write', 'sharing:write',
  'teams:read', 'teams:write', 'invoices:read', 'invoices:write', 'integrations:write', 'exports:write', 'webhooks:write', 'account:read', 'account:write',
] as const;
/** Ce que l'extension demande. */
export const EDITOR_SCOPES: string[] = ['heartbeats:write', 'stats:read', 'goals:read', 'goals:write', 'ai:read', 'ai:write', 'projects:read', 'account:read'];
/** Lecture seule, pour un agent branché en MCP. */
export const READ_SCOPES: string[] = ['stats:read', 'projects:read', 'ai:read', 'goals:read'];
export const WEBHOOK_EVENTS: WebhookEvent[] = ['goal.met', 'ai_budget.threshold_reached', 'report.ready', 'export.ready', 'import.completed', 'team.member_joined', 'ai_session.ended'];
export const EMBED_RANGES: Record<EmbedRange, string> = words({ last_7_days: '7 derniers jours', last_30_days: '30 derniers jours', all_time: 'depuis le début' });

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const invalid = (detail: string) => new ApiError(422, 'validation_failed', detail);
const missing = () => new ApiError(404, 'not_found', t('Ressource introuvable.'));
const need = <T>(value: T | null | undefined): T => { if (value == null) throw missing(); return value; };
const page = <T>(data: T[]): Page<T> => ({ data, next_cursor: null });
const pick = (body: Body, keys: readonly string[]): Body => Object.fromEntries(keys.filter((key) => body[key] !== undefined).map((key) => [key, body[key]]));
const token = (length = 24) => [...crypto.getRandomValues(new Uint8Array(length))].map((byte) => 'abcdefghijkmnpqrstuvwxyz23456789'[byte % 32]).join('');
const isUrl = (value: string, protocols = ['https:', 'http:']) => { try { return protocols.includes(new URL(value).protocol); } catch { return false; } };
const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const uid = (block: number, index: number) => `0193f0a2-0000-7000-8000-${String(block).padStart(4, '0')}${String(index).padStart(8, '0')}`;
/** Une cellule de tableur qui commence par = + - @ serait lue comme une formule. */
const csvCell = (value: unknown) => { const cell = String(value ?? ''); const safe = /^[=+\-@\t\r]/.test(cell) && Number.isNaN(Number(cell)) ? `'${cell}` : cell; return /[",\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe; };
export const toCsv = (rows: Record<string, unknown>[]) => { const keys = Object.keys(rows[0] ?? {}); return [keys.join(','), ...rows.map((row) => keys.map((key) => csvCell(row[key])).join(','))].join('\r\n'); };
const toBase64 = (value: string) => { const bytes = new TextEncoder().encode(value); let out = ''; for (let at = 0; at < bytes.length; at += 8192) out += String.fromCharCode(...bytes.subarray(at, at + 8192)); return btoa(out); };

interface TeamState { team: Team; members: Member[]; invites: TeamInvite[]; dashboards: TeamDashboard[]; budget: { monthly_limit_usd: number; alert_thresholds: number[] } | null }

export class Account {
  readonly #host: AccountHost;
  #filled = false;
  user: User = { ...DEMO_USER };
  readonly keys = new Map<string, { key: ApiKey; secret: string | null }>();
  readonly #machineNames = new Map<string, string>();
  readonly #goneMachines = new Set<string>();
  readonly #edits = new Map<string, Partial<Project>>();
  readonly #merged = new Map<string, string>();
  #jobs = new Map<string, { job: Job; started: number; seconds: number }>();
  #exports: { item: Export; input: Body; started: number }[] = [];
  provider: AssistantProvider | null = null;
  readonly conversations = new Map<string, { conversation: Conversation; messages: Message[] }>();
  integrations: Integration[] = [];
  rules: Rule[] = [];
  external: ExternalDuration[] = [];
  reports: ReportSettings = { daily: false, weekly: false, monthly: false, hour: 8 };
  profile: ProfileSettings = { enabled: false, bio: null, show_total_time: false, show_languages: false, show_projects: false, show_ai: false };
  embeds: Embed[] = [];
  participating = false;
  boards: Leaderboard[] = [];
  teams: TeamState[] = [];
  invoices: Invoice[] = [];
  webhooks: { hook: Webhook; deliveries: Delivery[] }[] = [];
  apps: OauthApp[] = [];
  grants: Grant[] = [];
  readonly #routes: { method: string; path: string; pattern: RegExp; handler: Handler }[];

  constructor(host: AccountHost) {
    this.#host = host;
    this.#routes = this.#table().map(([method, path, handler]) => ({ method, path, handler, pattern: new RegExp(`^${path.replace(/[.]/g, '\\.').replace(/:(\w+)/g, '(?<$1>[^/]+?)')}$`) }));
  }

  /** Toutes les routes tenues ici, pour les comparer au contrat. */
  get routes(): [method: string, path: string][] { return this.#routes.map(({ method, path }) => [method, path]); }

  /** Répond à une route, ou `null` si ce compte ne la connaît pas. `path` est donné sans `/api/v1`. */
  handle(method: string, path: string, { query = new URLSearchParams(), body = {}, raw }: AccountRequest = {}): AccountReply | null {
    const route = this.#routes.find((candidate) => candidate.method === method && candidate.pattern.test(path));
    if (!route) return null;
    const groups = route.pattern.exec(path)?.groups ?? {};
    const result = route.handler({ id: decodeURIComponent(groups.id ?? ''), sub: decodeURIComponent(groups.sub ?? ''), query, body: (body ?? {}) as Body, raw });
    if (result instanceof Reply) return result.reply;
    return result === undefined ? { status: 204 } : { status: 200, value: structuredClone(result) };
  }

  hasSecret(secret: string): boolean { return [...this.keys.values()].some((entry) => entry.secret === secret); }
  addKey(name: string, scopes: string[], secret = `tw_${token(32)}`, expires: string | null = null, id = crypto.randomUUID() as string): { key: ApiKey; secret: string } {
    const key: ApiKey = { id, name, prefix: secret.slice(0, 7), scopes, last_used_at: null, expires_at: expires, created_at: this.#iso() };
    this.keys.set(id, { key, secret });
    return { key, secret };
  }

  /** Noms, couleurs, taux et fusions choisis par l'utilisateur, posés sur les projets mesurés. */
  dress(projects: Project[]): Project[] {
    const list = projects.map((project) => ({ ...project, ...this.#edits.get(project.id), totals: { ...project.totals } }));
    for (const [from, to] of this.#merged) {
      const source = list.find((project) => project.id === from), target = list.find((project) => project.id === to);
      if (source && target) for (const key of Object.keys(target.totals) as (keyof Project['totals'])[]) target.totals[key] += source.totals[key];
    }
    return list.filter((project) => !this.#merged.has(project.id));
  }
  /** La même chose pour une répartition par projet. */
  fold(items: BreakdownItem[]): BreakdownItem[] {
    const list = items.map((item) => ({ ...item, label: this.#edits.get(item.key)?.name ?? item.label }));
    for (const [from, to] of this.#merged) {
      const source = list.find((item) => item.key === from), target = list.find((item) => item.key === to);
      if (source && target) { target.human_seconds += source.human_seconds; target.agent_seconds += source.agent_seconds; target.share += source.share; }
    }
    return list.filter((item) => !this.#merged.has(item.key));
  }
  /** Où va le temps d'un projet fusionné. */
  targetOf(id: string): string { return this.#merged.get(id) ?? id; }
  nameOf(id: string): string | undefined { return this.#edits.get(id)?.name; }

  /** Range une question et sa réponse dans une conversation. */
  remember(id: string, question: string, answer: string, evidence: Evidence[]): void {
    const entry = need(this.conversations.get(id));
    if (!entry.messages.length) entry.conversation.title = question.length > 60 ? `${question.slice(0, 59)}…` : question;
    const created_at = this.#iso();
    entry.messages.push({ id: crypto.randomUUID(), role: 'user', content: question, evidence: [], created_at }, { id: crypto.randomUUID(), role: 'assistant', content: answer, evidence, created_at });
    entry.conversation.updated_at = created_at;
  }

  /* Outils internes */

  #iso(offset = 0) { return new Date(this.#host.now() + offset).toISOString(); }
  #at(daysAgo: number, clock: string) { return new Date(`${addDays(this.#host.today(), -daysAgo)}T${clock}:00+01:00`).toISOString(); }
  #period(query: URLSearchParams): Period {
    const from = query.get('from') ?? '', to = query.get('to') ?? '';
    if (!/^\d{4}-\d\d-\d\d$/.test(from) || !/^\d{4}-\d\d-\d\d$/.test(to) || from > to) throw invalid(t('Les dates from et to sont obligatoires, au format AAAA-MM-JJ.'));
    return { from, to };
  }
  #job(kind: Job['kind'], seconds: number): Job {
    const job: Job = { id: crypto.randomUUID(), kind, status: 'queued', progress: 0, error: null, created_at: this.#iso(), finished_at: null };
    this.#jobs.set(job.id, { job, started: Date.now(), seconds });
    return job;
  }
  #advance(id: string): Job {
    const { job, started, seconds } = need(this.#jobs.get(id));
    if (job.status === 'queued' || job.status === 'running') {
      job.progress = Math.min(100, Math.floor(((Date.now() - started) / (seconds * 1000)) * 100));
      job.status = job.progress >= 100 ? 'succeeded' : 'running';
      if (job.status === 'succeeded') job.finished_at = this.#iso();
    }
    return job;
  }
  #project(id: string): Project { return need(this.dress(this.#host.projects()).find((project) => project.id === id)); }
  #days(days: number): Period { const to = this.#host.today(); return { from: addDays(to, 1 - days), to }; }
  #range(range: EmbedRange): Period { return this.#days(range === 'last_7_days' ? 7 : range === 'last_30_days' ? 30 : 365); }

  #exportState(entry: { item: Export; input: Body; started: number }): Export {
    const { item, input } = entry;
    if (item.status !== 'running' || Date.now() - entry.started < 1500) return item;
    const today = this.#host.today(), from = text(input.from) || addDays(today, -364), to = text(input.to) || today;
    const rows: Record<string, unknown>[] = item.scope === 'heartbeats' ? this.#host.heartbeats?.({ from, to }) ?? []
      : this.#host.timeline({ from, to }, 'day').points.filter((point) => point.human_seconds || point.agent_seconds).map((point) => ({ date: point.start.slice(0, 10), human_seconds: Math.round(point.human_seconds), agent_seconds: Math.round(point.agent_seconds) }));
    const content = item.format === 'csv' ? toCsv(rows) : JSON.stringify({ from, to, scope: item.scope, data: rows }, null, 2);
    item.status = 'ready';
    item.expires_at = this.#iso(7 * DAY);
    // Le serveur de test met le fichier dans le lien lui-même : rien à héberger.
    item.download_url = `data:${item.format === 'csv' ? 'text/csv' : 'application/json'};charset=utf-8;base64,${toBase64(content)}`;
    return item;
  }

  /** Commits plausibles, dont le temps vient des vrais totaux du projet. */
  #commits(project: Project, period: Period): Commit[] {
    if (!project.repository || !this.#filled) return [];
    const branches = this.#host.breakdown(period, 'branch', project.id).items;
    const messages = [t('Compter les sessions qui passent minuit'), t('Garder la file après une coupure'), t('Afficher le coût par outil'), t('Corriger le fuseau des rapports'), t('Ajouter un test sur les doublons'), t('Nettoyer les noms de fichiers masqués'), t('Mettre à jour la documentation')];
    const shares = [0.24, 0.19, 0.17, 0.14, 0.12, 0.09, 0.05], sums = this.#host.summary(period, project.id).totals;
    return messages.map((message, index) => ({
      sha: [...`${project.id}${index}`].reduce((hash, char) => (hash * 33 + char.charCodeAt(0)) % 0xfffffff, 5381).toString(16).padStart(7, 'a').repeat(6).slice(0, 40), message, author: this.user.username,
      committed_at: this.#at(Math.floor(index * 0.8), `${String(17 - (index % 5) * 2).padStart(2, '0')}:${String((index * 17) % 60).padStart(2, '0')}`), branch: branches[index % 3 === 2 ? 1 : 0]?.label ?? 'main',
      human_seconds: Math.round(sums.human_seconds * shares[index]!), agent_seconds: Math.round(sums.agent_seconds * shares[index]!),
    })).filter((commit) => { const day = commit.committed_at.slice(0, 10); return day >= period.from && day <= period.to; });
  }
  #pulls(project: Project): PullRequest[] {
    if (!project.repository || !this.#filled) return [];
    const { totals } = project, { url, provider } = project.repository;
    return ([[42, t('Suivre les sessions des agents'), 'open', 0.31, 5], [41, t('Garder l’activité hors ligne'), 'merged', 0.22, 4], [38, t('Rapports par email'), 'merged', 0.16, 3], [35, t('Essai d’un cache local'), 'closed', 0.06, 2]] as const)
      .map(([number, title, state, share, commits]) => ({ number, title, state, url: `${url}/${provider === 'gitlab' ? '-/merge_requests' : 'pull'}/${number}`, human_seconds: Math.round(totals.human_seconds * share), agent_seconds: Math.round(totals.agent_seconds * share), commits }));
  }

  publicProfile(username: string): PublicProfile {
    if (username !== this.user.username || !this.profile.enabled) throw missing();
    const period = this.#days(30), show = this.profile, { totals } = this.#host.summary(period);
    return {
      username, name: this.user.name, avatar_url: this.user.avatar_url, bio: show.bio, total_seconds: show.show_total_time ? Math.round(totals.human_seconds) : null,
      languages: show.show_languages ? this.#host.breakdown(period, 'language').items : null, projects: show.show_projects ? this.fold(this.#host.breakdown(period, 'project').items) : null, ai: show.show_ai ? totals : null,
    };
  }
  embedImage(value: string, theme: EmbedTheme = 'light'): string {
    const embed = need(this.embeds.find((item) => item.token === value));
    const period = this.#range(embed.range), project = embed.project_id ?? undefined, days = embed.range === 'all_time' ? 'week' : 'day';
    return embedSvg(embed.kind, {
      total: this.#host.summary(period, project).totals.human_seconds, range: EMBED_RANGES[embed.range],
      items: embed.kind === 'projects' ? this.fold(this.#host.breakdown(period, 'project').items) : this.#host.breakdown(period, 'language', project).items, points: this.#host.timeline(period, days).points,
    }, theme);
  }

  /** Les autres joueurs sont fictifs. Ta ligne vient de tes mesures. */
  #ranking(names: readonly string[], metric: Leaderboard['metric'], language: string | null, me = true): RankEntry[] {
    const week = this.#days(7), languages = this.#host.breakdown(week, 'language').items.filter((item) => item.human_seconds > 0);
    const own = language ? languages.find((item) => item.label === language)?.human_seconds ?? 0 : this.#host.summary(week).totals[metric === 'human_time' ? 'human_seconds' : 'agent_seconds'];
    const known = [['Rust', 'C'], ['TypeScript', 'CSS'], ['PHP', 'SQL'], ['Go', 'TypeScript'], ['Python', 'SQL'], ['Java', 'Kotlin'], ['PHP', 'TypeScript']];
    const rows = names.map((username, index) => ({ username, avatar_url: null, seconds: Math.round((31 - index * 3.4) * 3600 - index * 410) * (metric === 'human_time' ? 1 : 0.6) * (language ? 0.5 : 1), languages: known[index % known.length]! }))
      .filter((row) => !language || row.languages.includes(language));
    if (me && own > 0) rows.push({ username: this.user.username, avatar_url: null, seconds: Math.round(own), languages: languages.slice(0, 2).map((item) => item.label) });
    return rows.sort((a, b) => b.seconds - a.seconds).map((row, index) => ({ rank: index + 1, ...row, seconds: Math.round(row.seconds) }));
  }

  #team(id: string, allowed: Role[] = ['owner', 'admin', 'member', 'viewer']): TeamState {
    const state = need(this.teams.find(({ team }) => team.id === id));
    if (!allowed.includes(state.team.role)) throw new ApiError(403, 'forbidden', t('Ton rôle ne permet pas cette action.'));
    return state;
  }
  /** Ajoute une équipe d'exemple. Tu en es propriétaire. */
  seedTeam(team: Team, mates: readonly string[], projects: string[], budget: { monthly_limit_usd: number; alert_thresholds: number[] }): void {
    const roles: Role[] = ['admin', 'member', 'viewer'];
    this.teams.push({ team: { ...team }, budget: { monthly_limit_usd: budget.monthly_limit_usd, alert_thresholds: [...budget.alert_thresholds] }, invites: [{ id: uid(19, 1), email: 'sacha@exemple.test', role: 'member', expires_at: this.#iso(5 * DAY) }],
      dashboards: [{ id: uid(4, 1), name: team.name, project_names: projects, member_ids: [], anonymous: false, created_at: team.created_at }],
      members: [{ user_id: this.user.id, username: this.user.username, role: 'owner', consent_status: 'granted', joined_at: team.created_at },
        ...mates.map((name, index): Member => ({ user_id: uid(3, index + 2), username: name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, ''), role: roles[index % 3]!, consent_status: index === 2 ? 'pending' : 'granted', joined_at: team.created_at }))] });
  }
  budgetOf(id: string) { return this.teams.find(({ team }) => team.id === id)?.budget ?? null; }

  #invoiceLines(body: Body): InvoiceLine[] {
    const period = { from: text(body.from), to: text(body.to) }, rate = text(body.hourly_rate), ids = (body.project_ids as string[] | undefined) ?? [];
    return ids.map((id) => {
      const project = this.#project(id);
      return invoiceLine(t('Développement, {0}', project.name), this.#host.summary(period, id).totals.human_seconds, rate, id);
    }).filter((line) => line.hours > 0);
  }

  #table(): [string, string, Handler][] {
    const host = this.#host;
    const reply = (status: number, value?: unknown) => new Reply({ status, value: value === undefined ? undefined : structuredClone(value) });
    return [
      /* v0.1 : compte, clés, machines */
      ['GET', '/me', () => this.user],
      ['PATCH', '/me', ({ body }) => {
        if (body.username !== undefined && !/^[a-z0-9_-]{3,30}$/i.test(text(body.username))) throw invalid(t('Le nom d’utilisateur prend 3 à 30 lettres, chiffres, tirets.'));
        if (body.email !== undefined && !isEmail(text(body.email))) throw invalid(t('Cette adresse n’est pas valide.'));
        const email = body.email === undefined ? this.user.email : text(body.email);
        return (this.user = { ...this.user, ...pick(body, ['username', 'name']), email, email_verified: this.user.email_verified && email === this.user.email });
      }],
      ['DELETE', '/me', () => reply(202, this.#job('recompute', 2))],
      ['GET', '/api-keys', () => page([...this.keys.values()].map(({ key }) => key))],
      ['POST', '/api-keys', ({ body }) => {
        const scopes = (Array.isArray(body.scopes) ? body.scopes : []) as string[];
        if (!text(body.name)) throw invalid(t('Donne un nom à la clé.'));
        if (!scopes.length || scopes.some((scope) => !SCOPES.includes(scope as never))) throw invalid(t('Choisis au moins un droit.'));
        const { key, secret } = this.addKey(text(body.name), scopes, undefined, text(body.expires_at) || null);
        return reply(201, { secret, key });
      }],
      ['DELETE', '/api-keys/:id', ({ id }) => { if (!this.keys.delete(id)) throw missing(); }],
      ['GET', '/machines', () => page(this.#machines())],
      ['PATCH', '/machines/:id', ({ id, body }) => {
        need(this.#machines().find((machine) => machine.id === id));
        if (!text(body.name)) throw invalid(t('Le nom est vide.'));
        this.#machineNames.set(id, text(body.name));
        return this.#machines().find((machine) => machine.id === id);
      }],
      ['DELETE', '/machines/:id', ({ id }) => { need(this.#machines().find((machine) => machine.id === id)); this.#goneMachines.add(id); }],
      ['DELETE', '/heartbeats', ({ query }) => ({ deleted: host.deletePeriod?.(this.#period(query)) ?? 0 })],
      ['GET', '/stats/durations', ({ query }) => {
        const period = this.#period(query), project = query.get('project_id');
        const meetings = this.external.filter((item) => { const day = item.start.slice(0, 10); return day >= period.from && day <= period.to; })
          .map((item): TimeSpan => ({ start: item.start, end: item.end, seconds: (Date.parse(item.end) - Date.parse(item.start)) / 1000, project: item.project, category: item.category, source: 'external' }));
        const name = project ? this.#project(project).name : null;
        return page([...host.durations(period), ...meetings].filter((span) => !name || span.project === name).sort((a, b) => a.start.localeCompare(b.start)));
      }],
      ['PATCH', '/projects/:id', ({ id, body }) => {
        this.#project(id);
        if (body.name !== undefined && !text(body.name)) throw invalid(t('Le nom est vide.'));
        if (body.hourly_rate != null && !(Number(body.hourly_rate) >= 0)) throw invalid(t('Le taux doit être un nombre positif.'));
        this.#edits.set(id, { ...this.#edits.get(id), ...pick(body, ['color', 'archived', 'hourly_rate']), ...(body.name !== undefined && { name: text(body.name) }) });
        return this.#project(id);
      }],
      ['POST', '/projects/:id/merge', ({ id, body }) => {
        const source = text(body.source_project_id);
        this.#project(id); this.#project(source);
        if (source === id) throw invalid(t('Choisis deux projets différents.'));
        for (const [from, to] of this.#merged) if (to === source) this.#merged.set(from, id);
        this.#merged.set(source, id);
        return reply(202, this.#job('recompute', 1));
      }],

      /* v0.2 : import, export, tarifs */
      ['GET', '/ai/model-prices', () => page(this.#prices())],
      ['POST', '/imports/wakatime', ({ raw }) => { if (raw && host.importFile) host.importFile(raw); return reply(202, this.#job('import', 2.5)); }],
      ['GET', '/exports', () => page(this.#exports.map((entry) => this.#exportState(entry)))],
      ['POST', '/exports', ({ body }) => {
        if (!['json', 'csv'].includes(text(body.format)) || !['heartbeats', 'daily'].includes(text(body.scope))) throw invalid(t('Choisis un format et un contenu.'));
        const item: Export = { id: crypto.randomUUID(), format: body.format as Export['format'], scope: body.scope as Export['scope'], status: 'running', download_url: null, expires_at: null, created_at: this.#iso() };
        this.#exports.unshift({ item, input: body, started: Date.now() });
        return reply(202, item);
      }],
      ['GET', '/exports/:id', ({ id }) => this.#exportState(need(this.#exports.find(({ item }) => item.id === id)))],
      ['GET', '/jobs/:id', ({ id }) => this.#advance(id)],
      ['POST', '/jobs/:id/cancel', ({ id }) => { const job = this.#advance(id); if (job.status === 'running' || job.status === 'queued') Object.assign(job, { status: 'cancelled', finished_at: this.#iso() }); return job; }],

      /* v0.3 : assistant */
      ['GET', '/assistant/provider', () => need(this.provider)],
      ['PUT', '/assistant/provider', ({ body }) => {
        const provider = text(body.provider), base = text(body.base_url), key = text(body.api_key);
        if (!['anthropic', 'openai', 'compatible'].includes(provider) || !text(body.model)) throw invalid(t('Choisis un fournisseur et un modèle.'));
        if (provider === 'compatible' && !isUrl(base)) throw invalid(t('Donne l’adresse du modèle local ou compatible.'));
        const kept = this.provider?.provider === provider ? this.provider.key_hint : null;
        if (provider !== 'compatible' && !key && !kept) throw invalid(t('Colle ta clé.'));
        return (this.provider = { provider: provider as AssistantProvider['provider'], model: text(body.model), base_url: base || null, key_hint: key ? `…${key.slice(-4)}` : kept });
      }],
      ['DELETE', '/assistant/provider', () => { this.provider = null; }],
      ['GET', '/assistant/conversations', () => page([...this.conversations.values()].filter((entry) => entry.messages.length).map((entry) => entry.conversation).reverse())],
      ['POST', '/assistant/conversations', ({ body }) => {
        const conversation = { id: crypto.randomUUID(), title: text(body.title) || t('Conversation'), created_at: this.#iso(), updated_at: this.#iso() };
        this.conversations.set(conversation.id, { conversation, messages: [] });
        return reply(201, conversation);
      }],
      ['GET', '/assistant/conversations/:id', ({ id }) => need(this.conversations.get(id))],
      ['DELETE', '/assistant/conversations/:id', ({ id }) => { if (!this.conversations.delete(id)) throw missing(); }],
      ['POST', '/assistant/daily-summary', ({ body }) => {
        const date = text(body.date);
        if (!/^\d{4}-\d\d-\d\d$/.test(date)) throw invalid(t('Choisis un jour.'));
        const day = { from: date, to: date }, projects = this.fold(host.breakdown(day, 'project').items);
        const commits = this.dress(host.projects()).flatMap((project) => this.#commits(project, this.#days(30))).filter((commit) => commit.committed_at.startsWith(date));
        const meetings = this.external.filter((item) => item.start.startsWith(date)).map((item) => ({ title: item.title, seconds: (Date.parse(item.end) - Date.parse(item.start)) / 1000 }));
        return buildDailySummary(date, host.summary(day), projects, host.breakdown(day, 'branch').items, commits, meetings);
      }],

      /* v0.3 : intégrations */
      ['GET', '/integrations', () => page(this.integrations)],
      ['POST', '/integrations/:id/connect', ({ id }) => {
        const provider = id as IntegrationProvider;
        if (!['github', 'gitlab', 'slack', 'google_calendar', 'microsoft_calendar'].includes(provider)) throw missing();
        // Le vrai serveur renvoie l'adresse du fournisseur. Ici, on revient aussitôt, connecté.
        this.integrations = [...this.integrations.filter((item) => item.provider !== provider), { id: crypto.randomUUID(), provider, account: provider === 'slack' ? 'studio.slack.com' : provider.endsWith('calendar') ? this.user.email : 'studio', status: 'connected', scopes: ['read'], settings: {}, connected_at: this.#iso() }];
        return { authorize_url: `${host.siteUrl}/app/reglages/integrations?connecte=${provider}` };
      }],
      ['PATCH', '/integrations/:id', ({ id, body }) => { const item = need(this.integrations.find((candidate) => candidate.id === id)); Object.assign(item.settings, body.settings); return item; }],
      ['DELETE', '/integrations/:id', ({ id }) => { const before = this.integrations.length; this.integrations = this.integrations.filter((item) => item.id !== id); if (before === this.integrations.length) throw missing(); }],
      ['GET', '/integrations/:id/repositories', ({ id, query }) => {
        const { provider, account } = need(this.integrations.find((item) => item.id === id)), search = (query.get('search') ?? '').toLowerCase();
        const names = [...new Set([...host.projects().map((project) => project.name), 'site-vitrine', 'outils-internes', 'api-paiement'])];
        return page(names.map((name, index) => ({ id: uid(9, index), provider, full_name: `${account}/${name}`, url: `https://${provider}.com/${account}/${name}` })).filter((repository) => repository.full_name.toLowerCase().includes(search)));
      }],
      ['PUT', '/projects/:id/repository', ({ id, body }) => {
        this.#project(id);
        const { provider } = need(this.integrations.find((item) => item.id === body.integration_id)), full_name = text(body.full_name);
        if (!/^[\w.-]+(\/[\w.-]+)+$/.test(full_name)) throw invalid(t('Choisis un dépôt.'));
        this.#edits.set(id, { ...this.#edits.get(id), repository: { id, provider: provider === 'gitlab' ? 'gitlab' : 'github', full_name, url: `https://${provider}.com/${full_name}` } });
        return this.#project(id);
      }],
      ['DELETE', '/projects/:id/repository', ({ id }) => { this.#project(id); this.#edits.set(id, { ...this.#edits.get(id), repository: null }); }],
      ['GET', '/projects/:id/commits', ({ id, query }) => { const branch = query.get('branch'); return page(this.#commits(this.#project(id), query.get('from') ? this.#period(query) : this.#days(30)).filter((commit) => !branch || commit.branch === branch)); }],
      ['GET', '/projects/:id/pull-requests', ({ id, query }) => { const state = query.get('state'); return page(this.#pulls(this.#project(id)).filter((pull) => !state || pull.state === state)); }],

      /* v0.3 : règles et durées externes */
      ['GET', '/rules', () => page([...this.rules].sort((a, b) => a.position - b.position))],
      ['POST', '/rules', ({ body }) => { const rule = { id: crypto.randomUUID(), ...this.#rule(body), position: Number(body.position ?? nextPosition(this.rules)), enabled: body.enabled !== false } as Rule; this.rules.push(rule); return reply(201, rule); }],
      ['PATCH', '/rules/:id', ({ id, body }) => { const rule = need(this.rules.find((item) => item.id === id)); const next = { ...rule, ...pick(body, ['position', 'value', 'target_value', 'enabled']) } as Rule; this.#rule(next as unknown as Body); return Object.assign(rule, next); }],
      ['DELETE', '/rules/:id', ({ id }) => { const before = this.rules.length; this.rules = this.rules.filter((rule) => rule.id !== id); if (before === this.rules.length) throw missing(); }],
      ['POST', '/rules/preview', ({ body }) => previewRule(this.#rule(body), host.samples())],
      ['POST', '/rules/apply', ({ body }) => { host.applyRules?.(this.rules, text(body.from) || undefined, text(body.to) || undefined); return reply(202, this.#job('rules_apply', 2)); }],
      ['GET', '/external-durations', ({ query }) => {
        const from = query.get('from') ?? '0000', to = query.get('to') ?? '9999', source = query.get('source');
        return page(this.external.filter((item) => item.start.slice(0, 10) >= from && item.start.slice(0, 10) <= to && (!source || item.source === source)).sort((a, b) => a.start.localeCompare(b.start)));
      }],
      ['POST', '/external-durations/batch', ({ body }) => {
        const durations = (Array.isArray(body.durations) ? body.durations : []) as ExternalDuration[];
        if (!durations.length) throw invalid(t('Aucune durée à ajouter.'));
        const count = { accepted: 0, duplicates: 0, rejected: 0 };
        for (const item of durations) {
          if (!text(item.external_id) || !(Date.parse(item.end) > Date.parse(item.start))) count.rejected += 1;
          else if (this.external.some((known) => known.source === item.source && known.external_id === item.external_id)) count.duplicates += 1;
          else { this.external.push({ id: crypto.randomUUID(), external_id: item.external_id, source: item.source, category: item.category, start: new Date(item.start).toISOString(), end: new Date(item.end).toISOString(), title: item.title ?? null, project: item.project ?? null }); count.accepted += 1; }
        }
        return reply(202, count);
      }],
      ['DELETE', '/external-durations/:id', ({ id }) => { const before = this.external.length; this.external = this.external.filter((item) => item.id !== id); if (before === this.external.length) throw missing(); }],

      /* v0.3 : rapports et partage */
      ['GET', '/reports/settings', () => this.reports],
      ['PATCH', '/reports/settings', ({ body }) => {
        if (body.hour !== undefined && !(Number.isInteger(body.hour) && Number(body.hour) >= 0 && Number(body.hour) <= 23)) throw invalid(t('L’heure va de 0 à 23.'));
        return Object.assign(this.reports, pick(body, ['daily', 'weekly', 'monthly', 'hour']));
      }],
      ['POST', '/reports/preview', ({ body }) => {
        const days = { daily: 1, weekly: 7, monthly: 30 }[text(body.frequency) as ReportFrequency];
        if (!days) throw invalid(t('Fréquence inconnue.'));
        const period = this.#days(days);
        return buildReport(body.frequency as ReportFrequency, host.summary(period), this.fold(host.breakdown(period, 'project').items), `${host.siteUrl}/desabonnement?jeton=exemple`);
      }],
      ['POST', '/reports/unsubscribe', ({ body }) => { if (!text(body.token)) throw invalid(t('Ce lien est incomplet.')); Object.assign(this.reports, { daily: false, weekly: false, monthly: false }); }],
      ['GET', '/me/public-profile', () => this.profile],
      ['PATCH', '/me/public-profile', ({ body }) => { if (text(body.bio).length > 280) throw invalid(t('La présentation dépasse 280 caractères.')); return Object.assign(this.profile, pick(body, Object.keys(this.profile))); }],
      ['GET', '/public/users/:id', ({ id }) => this.publicProfile(id)],
      ['GET', '/embeds', () => page(this.embeds)],
      ['POST', '/embeds', ({ body }) => {
        if (!['badge', 'languages', 'activity', 'projects'].includes(text(body.kind)) || !(text(body.range) in EMBED_RANGES)) throw invalid(t('Choisis une image et une période.'));
        if (body.project_id) this.#project(text(body.project_id));
        const value = token();
        const embed: Embed = { id: crypto.randomUUID(), kind: body.kind as Embed['kind'], project_id: text(body.project_id) || null, range: body.range as EmbedRange, token: value, url: `${host.apiUrl()}/api/v1/public/embeds/${value}.svg`, created_at: this.#iso() };
        this.embeds.push(embed);
        return reply(201, embed);
      }],
      ['DELETE', '/embeds/:id', ({ id }) => { const before = this.embeds.length; this.embeds = this.embeds.filter((embed) => embed.id !== id); if (before === this.embeds.length) throw missing(); }],
      ['GET', '/public/embeds/:id.svg', ({ id, query }) => new Reply({ status: 200, raw: { type: 'image/svg+xml', body: this.embedImage(id, query.get('theme') === 'dark' ? 'dark' : 'light') } })],

      /* v0.3 : classements */
      ['GET', '/leaderboards/public', ({ query }) => page(this.#ranking(this.#filled ? ['lune-rousse', 'marteau', 'kofi_dev', 'petit-octet', 'sarcelle', 'brindille', 'zinc'] : [], 'human_time', query.get('language'), this.participating))],
      ['GET', '/leaderboards/public/participation', () => ({ enabled: this.participating })],
      ['PUT', '/leaderboards/public/participation', ({ body }) => ({ enabled: (this.participating = body.enabled === true) })],
      ['GET', '/leaderboards', () => page(this.boards)],
      ['POST', '/leaderboards', ({ body }) => {
        if (!text(body.name)) throw invalid(t('Donne un nom au classement.'));
        const board: Leaderboard = { id: crypto.randomUUID(), name: text(body.name), owner_id: this.user.id, metric: body.metric === 'agent_time' ? 'agent_time' : 'human_time', members: 1, created_at: this.#iso() };
        this.boards.push(board);
        return reply(201, board);
      }],
      ['POST', '/leaderboards/join', ({ body }) => {
        if (!text(body.token)) throw invalid(t('Cette invitation est incomplète.'));
        const board: Leaderboard = { id: crypto.randomUUID(), name: t('Classement rejoint'), owner_id: uid(8, 1), metric: 'human_time', members: 3, created_at: this.#iso() };
        this.boards.push(board);
        return board;
      }],
      ['DELETE', '/leaderboards/:id', ({ id }) => { const board = need(this.boards.find((item) => item.id === id)); if (board.owner_id !== this.user.id) throw new ApiError(403, 'forbidden', t('Seul son créateur peut le supprimer.')); this.boards = this.boards.filter((item) => item !== board); }],
      ['GET', '/leaderboards/:id/ranking', ({ id, query }) => { const board = need(this.boards.find((item) => item.id === id)); return page(this.#ranking(['camille', 'noah', 'ines', 'yao', 'lea'].slice(0, board.members - 1), board.metric, query.get('language'))); }],
      ['POST', '/leaderboards/:id/invitations', ({ id, body }) => { need(this.boards.find((item) => item.id === id)); if (!isEmail(text(body.email))) throw invalid(t('Cette adresse n’est pas valide.')); }],
      ['DELETE', '/leaderboards/:id/members/me', ({ id }) => { need(this.boards.find((item) => item.id === id)); this.boards = this.boards.filter((item) => item.id !== id); }],

      /* v1.0 : équipes */
      ['GET', '/teams', () => page(this.teams.map(({ team, members }) => ({ ...team, members: members.length })))],
      ['POST', '/teams', ({ body }) => {
        if (!text(body.name)) throw invalid(t('Donne un nom à l’équipe.'));
        const team: Team = { id: crypto.randomUUID(), name: text(body.name), slug: text(body.name).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'equipe', role: 'owner', members: 1, created_at: this.#iso() };
        this.teams.push({ team, invites: [], dashboards: [], budget: null, members: [{ user_id: this.user.id, username: this.user.username, role: 'owner', consent_status: 'pending', joined_at: this.#iso() }] });
        return reply(201, team);
      }],
      ['POST', '/teams/join', ({ body }) => { if (!text(body.token)) throw invalid(t('Cette invitation est incomplète.')); throw invalid(t('Cette invitation est inconnue ou a expiré.')); }],
      ['GET', '/teams/:id', ({ id }) => { const { team, members } = this.#team(id); return { ...team, members: members.length }; }],
      ['PATCH', '/teams/:id', ({ id, body }) => { const state = this.#team(id, ['owner', 'admin']); if (!text(body.name)) throw invalid(t('Le nom est vide.')); state.team.name = text(body.name); return { ...state.team, members: state.members.length }; }],
      ['DELETE', '/teams/:id', ({ id }) => { const state = this.#team(id, ['owner']); this.teams = this.teams.filter((item) => item !== state); }],
      ['GET', '/teams/:id/members', ({ id }) => page(this.#team(id).members)],
      ['PATCH', '/teams/:id/members/:sub', ({ id, sub, body }) => {
        const member = need(this.#team(id, ['owner', 'admin']).members.find((item) => item.user_id === sub));
        if (!['admin', 'member', 'viewer'].includes(text(body.role))) throw invalid(t('Ce rôle est inconnu.'));
        if (member.role === 'owner') throw new ApiError(403, 'forbidden', t('Le rôle du propriétaire ne change pas.'));
        member.role = body.role as Role;
        return member;
      }],
      ['DELETE', '/teams/:id/members/:sub', ({ id, sub }) => {
        const state = this.#team(id, sub === this.user.id ? undefined : ['owner', 'admin']), member = need(state.members.find((item) => item.user_id === sub));
        if (member.role === 'owner') throw new ApiError(403, 'forbidden', t('Le propriétaire ne peut pas être retiré.'));
        state.members = state.members.filter((item) => item !== member);
        if (sub === this.user.id) this.teams = this.teams.filter((item) => item !== state);
      }],
      ['GET', '/teams/:id/invitations', ({ id }) => page(this.#team(id, ['owner', 'admin']).invites)],
      ['POST', '/teams/:id/invitations', ({ id, body }) => {
        const state = this.#team(id, ['owner', 'admin']);
        if (!isEmail(text(body.email))) throw invalid(t('Cette adresse n’est pas valide.'));
        if (!['admin', 'member', 'viewer'].includes(text(body.role))) throw invalid(t('Ce rôle est inconnu.'));
        if (state.invites.some((invite) => invite.email === text(body.email))) throw new ApiError(409, 'conflict', t('Cette personne est déjà invitée.'));
        const invite: TeamInvite = { id: crypto.randomUUID(), email: text(body.email), role: body.role as TeamInvite['role'], expires_at: this.#iso(7 * DAY) };
        state.invites.push(invite);
        return reply(201, invite);
      }],
      ['DELETE', '/teams/:id/invitations/:sub', ({ id, sub }) => { const state = this.#team(id, ['owner', 'admin']); need(state.invites.find((item) => item.id === sub)); state.invites = state.invites.filter((item) => item.id !== sub); }],
      ['PUT', '/teams/:id/ai/budget', ({ id, body }) => {
        const state = this.#team(id, ['owner', 'admin']), limit = Number(body.monthly_limit_usd), thresholds = (body.alert_thresholds as number[] | undefined) ?? [80, 100];
        if (!(limit > 0) || thresholds.some((value) => !(value > 0 && value <= 100))) throw invalid(t('Donne un budget positif et des seuils entre 1 et 100.'));
        state.budget = { monthly_limit_usd: limit, alert_thresholds: [...thresholds].sort((a, b) => a - b) };
        const spent = Math.round(host.summary({ from: `${host.today().slice(0, 8)}01`, to: host.today() }).totals.ai_cost_usd * 100) / 100;
        return { ...state.budget, spent_usd: spent, ratio: spent / limit };
      }],
      ['GET', '/teams/:id/dashboards', ({ id }) => page(this.#team(id).dashboards)],
      ['POST', '/teams/:id/dashboards', ({ id, body }) => { const state = this.#team(id, ['owner', 'admin']); const board = this.#dashboard(body); state.dashboards.push(board); return reply(201, board); }],
      ['PUT', '/teams/:id/dashboards/:sub', ({ id, sub, body }) => { const board = need(this.#team(id, ['owner', 'admin']).dashboards.find((item) => item.id === sub)); return Object.assign(board, this.#dashboard(body), { id: board.id, created_at: board.created_at }); }],
      ['DELETE', '/teams/:id/dashboards/:sub', ({ id, sub }) => { const state = this.#team(id, ['owner', 'admin']); need(state.dashboards.find((item) => item.id === sub)); state.dashboards = state.dashboards.filter((item) => item.id !== sub); }],

      /* v1.0 : factures */
      ['GET', '/invoices', ({ query }) => { const status = query.get('status'); return page(this.invoices.filter((invoice) => !status || invoice.status === status)); }],
      ['POST', '/invoices', ({ body }) => {
        const period = this.#period(new URLSearchParams({ from: text(body.from), to: text(body.to) })), tax = Number(body.tax_rate ?? 0);
        if (!text(body.client_name)) throw invalid(t('Écris le nom du client.'));
        if (!isAmount(text(body.hourly_rate)) || !toCents(text(body.hourly_rate))) throw invalid(t('Le taux doit ressembler à 45 ou 45.50.'));
        if (!(tax >= 0 && tax <= 100)) throw invalid(t('La taxe va de 0 à 100 %.'));
        if (!/^[A-Z]{3}$/.test(text(body.currency))) throw invalid(t('La devise prend trois lettres, comme EUR.'));
        const lines = this.#invoiceLines(body);
        if (!lines.length) throw invalid(t('Aucun temps à facturer sur ces projets et ces dates.'));
        const invoice: Invoice = { id: crypto.randomUUID(), number: null, status: 'draft', client_name: text(body.client_name), client_address: text(body.client_address) || null, currency: text(body.currency), ...period, lines, tax_rate: tax, ...invoiceTotals(lines, tax), issued_at: null, due_at: text(body.due_at) || null };
        this.invoices.unshift(invoice);
        return reply(201, invoice);
      }],
      ['GET', '/invoices/:id', ({ id }) => need(this.invoices.find((invoice) => invoice.id === id))],
      ['PATCH', '/invoices/:id', ({ id, body }) => {
        const invoice = need(this.invoices.find((item) => item.id === id));
        if (body.status !== undefined) {
          if (invoice.status !== 'issued' || !['paid', 'void'].includes(text(body.status))) throw new ApiError(409, 'conflict', t('Seule une facture émise peut être payée ou annulée.'));
          return Object.assign(invoice, { status: body.status });
        }
        if (invoice.status !== 'draft') throw new ApiError(409, 'conflict', t('Une facture émise ne se modifie plus.'));
        const lines = ((body.lines as InvoiceLine[] | undefined) ?? invoice.lines).map((line) => {
          if (!text(line.description) || !(Number(line.hours) >= 0) || !isAmount(String(line.rate))) throw invalid(t('Une ligne est incomplète.'));
          return invoiceLine(text(line.description), Number(line.hours) * 3600, String(line.rate), line.project_id ?? null);
        });
        const tax = Number(body.tax_rate ?? invoice.tax_rate);
        if (!(tax >= 0 && tax <= 100)) throw invalid(t('La taxe va de 0 à 100 %.'));
        return Object.assign(invoice, pick(body, ['client_name', 'client_address', 'due_at']), { lines, tax_rate: tax, ...invoiceTotals(lines, tax) });
      }],
      ['DELETE', '/invoices/:id', ({ id }) => { const invoice = need(this.invoices.find((item) => item.id === id)); if (invoice.status !== 'draft') throw new ApiError(409, 'conflict', t('Une facture émise ne se supprime pas. Annule-la.')); this.invoices = this.invoices.filter((item) => item !== invoice); }],
      ['POST', '/invoices/:id/issue', ({ id }) => {
        const invoice = need(this.invoices.find((item) => item.id === id));
        if (invoice.status !== 'draft') throw new ApiError(409, 'conflict', t('Cette facture est déjà émise.'));
        const year = host.today().slice(0, 4), count = this.invoices.filter((item) => item.number?.startsWith(year)).length + 1;
        return Object.assign(invoice, { status: 'issued', number: `${year}-${String(count).padStart(3, '0')}`, issued_at: this.#iso() });
      }],
      ['GET', '/invoices/:id/pdf', ({ id }) => {
        const invoice = need(this.invoices.find((item) => item.id === id));
        const issuer = { name: this.user.name ?? this.user.username, email: this.user.email };
        const body = host.fonts && needsFonts(invoice, issuer) ? host.fonts().then((fonts) => invoicePdf(invoice, issuer, fonts)) : invoicePdf(invoice, issuer);
        return new Reply({ status: 200, raw: { type: 'application/pdf', name: `facture-${invoice.number ?? 'brouillon'}.pdf`, body } });
      }],

      /* v1.0 : webhooks et applications */
      ['GET', '/webhooks', () => page(this.webhooks.map(({ hook }) => hook))],
      ['POST', '/webhooks', ({ body }) => {
        const hook: Webhook = { id: crypto.randomUUID(), ...this.#hook(body), team_id: text(body.team_id) || null, enabled: true, created_at: this.#iso() };
        this.webhooks.push({ hook, deliveries: [] });
        return reply(201, { webhook: hook, signing_secret: `whsec_${token(32)}` });
      }],
      ['PATCH', '/webhooks/:id', ({ id, body }) => { const { hook } = need(this.webhooks.find((item) => item.hook.id === id)); return Object.assign(hook, this.#hook({ ...hook, ...body }), typeof body.enabled === 'boolean' && { enabled: body.enabled }); }],
      ['DELETE', '/webhooks/:id', ({ id }) => { const before = this.webhooks.length; this.webhooks = this.webhooks.filter(({ hook }) => hook.id !== id); if (before === this.webhooks.length) throw missing(); }],
      ['POST', '/webhooks/:id/test', ({ id }) => {
        const entry = need(this.webhooks.find((item) => item.hook.id === id));
        // Aucun appel ne part : le serveur de test ne contacte jamais une adresse extérieure.
        const delivery: Delivery = { id: crypto.randomUUID(), event: entry.hook.events[0]!, status: 'delivered', response_code: 200, attempts: 1, created_at: this.#iso() };
        entry.deliveries.unshift(delivery);
        return reply(202, delivery);
      }],
      ['GET', '/webhooks/:id/deliveries', ({ id }) => page(need(this.webhooks.find((item) => item.hook.id === id)).deliveries)],
      ['POST', '/webhooks/:id/deliveries/:sub/retry', ({ id, sub }) => { const delivery = need(need(this.webhooks.find((item) => item.hook.id === id)).deliveries.find((item) => item.id === sub)); return reply(202, Object.assign(delivery, { attempts: delivery.attempts + 1, status: 'delivered', response_code: 200 })); }],
      ['GET', '/oauth/apps', () => page(this.apps)],
      ['POST', '/oauth/apps', ({ body }) => {
        const app: OauthApp = { id: crypto.randomUUID(), ...this.#app(body), client_id: `twapp_${token(16)}`, confidential: body.confidential === true, created_at: this.#iso() };
        this.apps.push(app);
        return reply(201, { app, client_secret: app.confidential ? `twsec_${token(32)}` : null });
      }],
      ['PATCH', '/oauth/apps/:id', ({ id, body }) => { const app = need(this.apps.find((item) => item.id === id)); return Object.assign(app, this.#app({ ...app, ...body })); }],
      ['DELETE', '/oauth/apps/:id', ({ id }) => { const before = this.apps.length; this.apps = this.apps.filter((app) => app.id !== id); if (before === this.apps.length) throw missing(); }],
      ['POST', '/oauth/apps/:id/secret', ({ id }) => { const app = need(this.apps.find((item) => item.id === id)); if (!app.confidential) throw invalid(t('Une application publique n’a pas de secret.')); return { app, client_secret: `twsec_${token(32)}` }; }],
      ['GET', '/oauth/grants', () => page(this.grants)],
      ['DELETE', '/oauth/grants/:id', ({ id }) => { const before = this.grants.length; this.grants = this.grants.filter((grant) => grant.id !== id); if (before === this.grants.length) throw missing(); }],
    ];
  }

  #machines(): Machine[] {
    return this.#host.breakdown(this.#days(30), 'machine').items.map((item, index): Machine => ({
      id: machineId(item.key), name: item.label, os: /mac/i.test(item.label) ? 'macOS' : /pc|win/i.test(item.label) ? 'Windows' : 'Linux', editor: 'VS Code', last_seen_at: this.#iso(-index * 26 * 3_600_000),
    })).filter((machine) => !this.#goneMachines.has(machine.id)).map((machine) => ({ ...machine, name: this.#machineNames.get(machine.id) ?? machine.name }));
  }
  #prices(): ModelPrice[] {
    if (!this.#filled) return [];
    return ([[t('Modèle avancé'), 5, 25, 0.5, 6.25], [t('Modèle rapide'), 1, 5, 0.1, 1.25], [t('Modèle local'), 0, 0, null, null]] as const).map(([model, input, output, read, write], index) => ({
      id: uid(10, index), model, input_per_million_usd: input, output_per_million_usd: output, cache_read_per_million_usd: read, cache_write_per_million_usd: write, effective_from: '2026-10-01', effective_to: null,
    }));
  }
  #rule(body: Body): RuleInput & { target_field: Rule['target_field']; target_value: string | null } {
    const rule = { ...pick(body, ['field', 'operator', 'action']), value: String(body.value ?? ''), target_field: (body.action === 'set' ? body.target_field ?? null : null) as Rule['target_field'], target_value: body.action === 'set' ? text(body.target_value) || null : null } as RuleInput & { target_field: Rule['target_field']; target_value: string | null };
    const problem = ruleProblem(rule);
    if (problem) throw invalid(problem);
    return rule;
  }
  #hook(body: Body): { url: string; events: WebhookEvent[] } {
    const events = (body.events as WebhookEvent[] | undefined) ?? [];
    if (!isUrl(text(body.url), ['https:'])) throw invalid(t('L’adresse doit commencer par https://.'));
    if (!events.length || events.some((event) => !WEBHOOK_EVENTS.includes(event))) throw invalid(t('Choisis au moins un événement.'));
    return { url: text(body.url), events };
  }
  #app(body: Body): { name: string; redirect_uris: string[] } {
    const uris = ((body.redirect_uris as string[] | undefined) ?? []).map((uri) => text(uri)).filter(Boolean);
    if (!text(body.name)) throw invalid(t('Donne un nom à l’application.'));
    if (!uris.length || uris.some((uri) => !isUrl(uri, ['https:']) && !/^http:\/\/(localhost|127\.0\.0\.1)([:/]|$)/.test(uri))) throw invalid(t('Chaque adresse de retour commence par https://, sauf en local.'));
    return { name: text(body.name), redirect_uris: uris };
  }
  #dashboard(body: Body): TeamDashboard {
    if (!text(body.name)) throw invalid(t('Donne un nom au tableau.'));
    return { id: crypto.randomUUID(), name: text(body.name), project_names: (body.project_names as string[] | undefined) ?? [], member_ids: (body.member_ids as string[] | undefined) ?? [], anonymous: body.anonymous === true, created_at: this.#iso() };
  }

  /** Ajoute des exemples. Tout reste privé : rien n'est partagé avant un choix. */
  fill(): this {
    this.#filled = true;
    const names = this.#host.projects().map((project) => project.name), first = names[0] ?? 'tickwise', second = names[1] ?? first;
    this.integrations = [{ id: uid(11, 1), provider: 'github', account: 'studio', status: 'connected', scopes: ['repo:read'], settings: {}, connected_at: this.#at(40, '09:20') }];
    this.rules = [{ id: uid(12, 1), position: 1, field: 'entity', operator: 'contains', value: '.test.', action: 'set', target_field: 'category', target_value: 'writing_tests', enabled: true }];
    this.external = ([[0, '11:15', '11:45', t('Point d’équipe'), second], [1, '14:00', '15:00', t('Démo client'), second], [4, '10:00', '10:30', t('Point d’équipe'), null]] as const).map(([ago, start, end, title, project], index) => ({ id: uid(13, index), external_id: `exemple-${index}`, source: 'google_calendar', title, category: 'meeting', project, start: this.#at(ago, start), end: this.#at(ago, end) }));
    this.reports = { daily: false, weekly: true, monthly: false, hour: 8 };
    this.embeds = [];
    this.boards = [{ id: uid(14, 1), name: t('Les copains du code'), owner_id: this.user.id, metric: 'human_time', members: 5, created_at: this.#at(60, '20:00') }];
    this.webhooks = [{ hook: { id: uid(15, 1), url: 'https://exemple.test/tickwise', events: ['goal.met', 'export.ready'], team_id: null, enabled: true, created_at: this.#at(20, '10:00') }, deliveries: [
      { id: uid(16, 1), event: 'goal.met', status: 'delivered', response_code: 200, attempts: 1, created_at: this.#at(1, '18:04') }, { id: uid(16, 2), event: 'export.ready', status: 'failed', response_code: 500, attempts: 3, created_at: this.#at(3, '09:31') }] }];
    this.grants = [{ id: uid(17, 1), app_name: t('Barre de menus'), scopes: ['stats:read'], created_at: this.#at(12, '11:00'), last_used_at: this.#at(0, '09:00') }];
    const project = this.#host.projects().find((item) => item.hourly_rate) ?? this.#host.projects()[0];
    if (project) for (const [index, [client, status, back]] of ([[t('Atelier Nord'), 'issued', 0], [t('Atelier Nord'), 'paid', 1]] as const).entries()) {
      const line = invoiceLine(t('Développement, {0}', project.name), (index ? 41.5 : 36.25) * 3600, fromCents(Math.round((project.hourly_rate ?? 45) * 100)), project.id);
      this.invoices.push({ id: uid(18, index), number: `${this.#at(back * 30, '10:00').slice(0, 4)}-${String(2 - index).padStart(3, '0')}`, status, client_name: client, client_address: t('12 rue des Ateliers\n44000 Nantes'), currency: 'EUR', from: addDays(this.#host.today(), -(back + 1) * 30), to: addDays(this.#host.today(), -back * 30 - 1), lines: [line], tax_rate: 20, ...invoiceTotals([line], 20), issued_at: this.#at(back * 30, '10:00'), due_at: addDays(this.#host.today(), 30 - back * 30) });
    }
    return this;
  }
}

/** Même identifiant pour le même nom de machine. */
function machineId(name: string): string {
  let hash = 2166136261;
  for (const char of name) hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619) >>> 0;
  return `0193f0a2-0000-7000-8000-0001${hash.toString(16).padStart(8, '0')}`;
}

class Reply { readonly reply: AccountReply; constructor(reply: AccountReply) { this.reply = reply; } }
