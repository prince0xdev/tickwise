import {
  Account, addDays, type AiBudget, type AiCosts, type AiSession, type AiSummary, ApiError, type Branch, type Breakdown, type Consent, type ConversationDetail, DEMO_NOW, DEMO_TODAY, DEMO_USER, demoAiCosts, demoAiSummary, demoBranches, demoBreakdown, demoBudget, demoConsent, demoDashboardStats, demoDurations, demoFiles, demoGoalProgress, demoGoals, demoHeartbeats, demoPrivacy, demoProjects, demoSamples, demoSessions, demoSettings, demoSummary, demoTeam, demoTimeline, demoToday, type Dimension, EDITOR_SCOPES, type Embed, type EmbedTheme, type Evidence, formatDuration, formatUsd, type Goal, type GoalInput, type GoalProgress, type Interval, type Member, type Page, type Period, type Privacy, type Project, type ProjectFile, type RequestOptions, type Settings, type Summary, t, type Team, type TeamDashboard, type TeamStats, TickwiseClient, type Timeline, toApiError, type Today, words,
} from '@tickwise/core';
import { invoiceFonts } from './invoice-fonts';

export type GoalWithProgress = Goal & { progress: GoalProgress | null };
export interface TeamView { teams: Team[]; team: Team; dashboards: TeamDashboard[]; dashboard: TeamDashboard | null; stats: TeamStats | null; budget: AiBudget | null; consent: Consent }
export interface AnswerHandlers { onDelta(text: string): void; onEvidence(evidence: Evidence): void }

/** Tout ce que l'interface sait lire et modifier. Deux versions : démonstration et vraie API. */
export interface Source {
  currentDate(): string;
  today(): Promise<Today>;
  summary(period: Period, projectId?: string): Promise<Summary>;
  timeline(period: Period, interval: Interval, projectId?: string): Promise<Timeline>;
  breakdown(period: Period, by: Dimension, projectId?: string): Promise<Breakdown>;
  projects(archived?: boolean): Promise<Project[]>;
  project(id: string): Promise<{ project: Project; branches: Branch[]; files: ProjectFile[] }>;
  renameProject(id: string, name: string): Promise<Project>;
  aiSummary(period: Period): Promise<AiSummary>;
  aiCosts(period: Period, by: AiCosts['by']): Promise<AiCosts>;
  sessions(period: Period): Promise<AiSession[]>;
  goals(): Promise<GoalWithProgress[]>;
  createGoal(input: GoalInput): Promise<void>;
  deleteGoal(id: string): Promise<void>;
  settings(): Promise<Settings>;
  updateSettings(patch: Partial<Settings>): Promise<Settings>;
  privacy(): Promise<Privacy>;
  updatePrivacy(patch: Partial<Privacy>): Promise<Privacy>;
  /** L'équipe et le tableau demandés, ou les premiers. */
  team(period: Period, id?: string, dashboardId?: string): Promise<TeamView | null>;
  updateConsent(teamId: string, consent: Consent): Promise<Consent>;
  ask(question: string, handlers: AnswerHandlers, signal: AbortSignal): Promise<void>;
  approveDevice(userCode: string, approve: boolean): Promise<void>;
  /** Reprend une ancienne conversation, ou en commence une neuve avec `null`. */
  openConversation(id: string | null): Promise<ConversationDetail | null>;
  /** Toute autre route du contrat, sans `/api/v1`. La démonstration y répond avec un compte en mémoire. */
  request<T>(method: string, path: string, options?: RequestOptions): Promise<T>;
  list<T>(path: string, query?: RequestOptions['query']): Promise<T[]>;
  /** Adresse d'un fichier à ouvrir ou à enregistrer. */
  fileUrl(path: string): Promise<string>;
  embedImage(embed: Embed, theme: EmbedTheme): string;
}

/** Les listes du contrat arrivent par pages : on suit le curseur, avec une limite de sécurité. */
async function everyPage<T>(read: (cursor?: string) => Promise<Page<T>>): Promise<T[]> {
  const rows: T[] = [];
  let cursor: string | undefined;
  for (let turn = 0; turn < 20; turn += 1) {
    const page = await read(cursor);
    rows.push(...page.data);
    if (!page.next_cursor) break;
    cursor = page.next_cursor;
  }
  return rows;
}

const DEMO_PEOPLE = words(['Camille', 'Noah', 'Inès']);

export class DemoSource implements Source {
  #goals = structuredClone(demoGoals);
  #settings = { ...demoSettings };
  #privacy = structuredClone(demoPrivacy);
  #consent = structuredClone(demoConsent);
  #conversation: string | null = null;
  #account = new Account({
    now: () => Date.parse(DEMO_NOW), today: () => DEMO_TODAY, siteUrl: globalThis.location?.origin ?? 'https://tickwise.example', apiUrl: () => 'https://tickwise.example',
    projects: demoProjects, files: demoFiles, summary: ({ from, to }, project) => demoSummary(from, to, project), breakdown: ({ from, to }, by, project) => demoBreakdown(from, to, by, project),
    timeline: ({ from, to }, interval) => demoTimeline(from, to, interval), samples: demoSamples, fonts: invoiceFonts, heartbeats: ({ from, to }) => demoHeartbeats(from, to),
    durations: ({ from, to }) => { const spans = []; for (let day = from; day <= to; day = addDays(day, 1)) spans.push(...demoDurations(day)); return spans; },
  }).fill();

  constructor() {
    this.#account.addKey('VS Code, macbook-studio', EDITOR_SCOPES);
    this.#account.seedTeam(demoTeam, DEMO_PEOPLE, ['boutique-api', 'tickwise'], demoBudget);
  }

  async request<T>(method: string, path: string, { query = {}, body, form }: RequestOptions = {}): Promise<T> {
    const search = new URLSearchParams(Object.entries(query).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]));
    const file = form?.get('file');
    const reply = this.#account.handle(method, path, { query: search, body, raw: file instanceof Blob ? new Uint8Array(await file.arrayBuffer()) : undefined });
    if (!reply) throw new ApiError(501, 'not_implemented', t('Cette action n’existe pas en démonstration.'));
    return reply.value as T;
  }
  async list<T>(path: string, query?: RequestOptions['query']) { return (await this.request<Page<T>>('GET', path, { query })).data; }
  async fileUrl(path: string) {
    const raw = this.#account.handle('GET', path)?.raw;
    return raw ? URL.createObjectURL(new Blob([await raw.body], { type: raw.type })) : '';
  }
  embedImage(embed: Embed, theme: EmbedTheme) { return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(this.#account.embedImage(embed.token, theme))}`; }

  currentDate() { return DEMO_TODAY; }
  async today() {
    const today = demoToday(), projects = this.#account.fold(today.projects);
    return { ...today, projects, goals: this.#goals.map(demoGoalProgress), current_project: today.current_project && { ...today.current_project, name: this.#account.nameOf(today.current_project.id) ?? today.current_project.name } };
  }
  async summary({ from, to }: Period, project?: string) { return demoSummary(from, to, project); }
  async timeline({ from, to }: Period, interval: Interval, project?: string) { return demoTimeline(from, to, interval, project); }
  async breakdown({ from, to }: Period, by: Dimension, project?: string) {
    const result = demoBreakdown(from, to, by, project);
    return by === 'project' ? { ...result, items: this.#account.fold(result.items) } : result;
  }
  async projects(archived = false) { return this.#account.dress(demoProjects()).filter((project) => project.archived === archived); }
  async project(id: string) {
    const project = this.#account.dress(demoProjects()).find((candidate) => candidate.id === id);
    if (!project) throw new Error(t('Ce projet n’existe pas.'));
    return { project, branches: demoBranches(id), files: demoFiles(id) };
  }
  renameProject(id: string, name: string) { return this.request<Project>('PATCH', `/projects/${id}`, { body: { name } }); }
  async aiSummary({ from, to }: Period) { return demoAiSummary(from, to); }
  async aiCosts({ from, to }: Period, by: AiCosts['by']) { return demoAiCosts(from, to, by); }
  async sessions() { return demoSessions(); }
  async goals() { return this.#goals.map((goal) => ({ ...goal, progress: demoGoalProgress(goal) })); }
  async createGoal(input: GoalInput) {
    this.#goals.push({ ...input, project_ids: input.project_ids ?? [], languages: input.languages ?? [], id: crypto.randomUUID(), active: true, created_at: new Date().toISOString() });
  }
  async deleteGoal(id: string) { this.#goals = this.#goals.filter((goal) => goal.id !== id); }
  async settings() { return this.#settings; }
  async updateSettings(patch: Partial<Settings>) { return (this.#settings = { ...this.#settings, ...patch }); }
  async privacy() { return this.#privacy; }
  async updatePrivacy(patch: Partial<Privacy>) { return (this.#privacy = { ...this.#privacy, ...patch }); }
  async team({ from, to }: Period, id?: string, dashboardId?: string) {
    const teams = await this.list<Team>('/teams');
    const team = teams.find((item) => item.id === id) ?? teams[0];
    if (!team) return null;
    const budget = this.#account.budgetOf(team.id);
    // Une équipe que tu viens de créer est vide : seule l'équipe d'exemple a des chiffres.
    const sample = team.id === demoTeam.id;
    const [dashboards, members] = await Promise.all([this.list<TeamDashboard>(`/teams/${team.id}/dashboards`), this.list<Member>(`/teams/${team.id}/members`)]);
    const dashboard = dashboards.find((item) => item.id === dashboardId) ?? dashboards[0] ?? null;
    const names = members.filter((member) => dashboard?.member_ids.includes(member.user_id)).map((member) => (member.user_id === DEMO_USER.id ? t('Toi') : member.username));
    return { teams, team, dashboards, dashboard, stats: sample && dashboard ? demoDashboardStats(from, to, dashboard, names) : null, consent: { ...this.#consent, team_id: team.id }, budget: budget && { ...budget, spent_usd: sample ? demoBudget.spent_usd : 0, ratio: sample ? demoBudget.spent_usd / budget.monthly_limit_usd : 0 } };
  }
  async updateConsent(_teamId: string, consent: Consent) { return (this.#consent = consent); }
  async approveDevice() {}
  async openConversation(id: string | null) {
    this.#conversation = id;
    return id ? this.request<ConversationDetail>('GET', `/assistant/conversations/${id}`) : null;
  }

  /** Réponses calculées sur les données de démonstration, sans modèle d'IA. */
  async ask(question: string, { onDelta, onEvidence: show }: AnswerHandlers, signal: AbortSignal) {
    const evidence: Evidence[] = [];
    const onEvidence = (item: Evidence) => { evidence.push(item); show(item); };
    const to = DEMO_TODAY;
    const from = addDays(to, -6);
    const text = question.toLowerCase();
    let answer: string;
    if (/co[uû]t|cher|budget|d[ée]pens|\$/.test(text)) {
      const costs = demoAiCosts(from, to, 'project');
      const first = costs.items[0];
      answer = t('Sur 7 jours, tes agents ont coûté environ {0}. Le projet le plus cher est {1}, avec {2}. C’est une estimation à partir des tokens.', formatUsd(costs.total_usd), first?.label, formatUsd(first?.cost_usd ?? 0));
      onEvidence({ tool: 'get_ai_costs', from, to, filters: { by: 'project' }, result: Object.fromEntries(costs.items.map((item) => [item.label, formatUsd(item.cost_usd)])) });
    } else if (/standup|r[ée]sum|aujourd|jour/.test(text)) {
      const today = demoToday();
      answer = t('Aujourd’hui : {0} de code, surtout sur {1} ({2}). Tes agents ont travaillé {3}, dont une session encore active.', formatDuration(today.totals.human_seconds), today.projects[0]?.label, today.current_project?.branch, formatDuration(today.totals.agent_seconds));
      onEvidence({ tool: 'get_today', from: to, to, filters: {}, result: Object.fromEntries(today.projects.map((item) => [item.label, formatDuration(item.human_seconds)])) });
    } else {
      const summary = demoSummary(from, to);
      const projects = demoBreakdown(from, to, 'project').items;
      answer = t('Sur 7 jours, tu as codé {0}. {1} a pris {2}, puis {3} {4}.', formatDuration(summary.totals.human_seconds), projects[0]?.label, formatDuration(projects[0]?.human_seconds ?? 0), projects[1]?.label, formatDuration(projects[1]?.human_seconds ?? 0));
      onEvidence({ tool: 'get_summary', from, to, filters: { by: 'project' }, result: Object.fromEntries(projects.map((item) => [item.label, formatDuration(item.human_seconds)])) });
    }
    this.#conversation ??= (await this.request<{ id: string }>('POST', '/assistant/conversations', { body: {} })).id;
    this.#account.remember(this.#conversation, question, answer, evidence);
    for (const word of answer.split(/(?<= )/)) {
      if (signal.aborted) return;
      onDelta(word);
      await new Promise((resolve) => setTimeout(resolve, 18));
    }
  }
}

export class ApiSource implements Source {
  #client = new TickwiseClient({ baseUrl: `${globalThis.location?.origin ?? ''}/api/proxy` });
  #conversationId: string | null = null;

  currentDate() { return new Intl.DateTimeFormat('en-CA').format(new Date()); }
  today() { return this.#client.today(); }
  request<T>(method: string, path: string, options?: RequestOptions) { return this.#client.request<T>(method, path, options); }
  list<T>(path: string, query?: RequestOptions['query']) { return everyPage((cursor) => this.#client.request<Page<T>>('GET', path, { query: { ...query, cursor } })); }
  async fileUrl(path: string) { return `/api/proxy/api/v1${path}`; }
  embedImage(embed: Embed, theme: EmbedTheme) { return `${embed.url}?theme=${theme}`; }
  async openConversation(id: string | null) {
    this.#conversationId = id;
    return id ? this.#client.request<ConversationDetail>('GET', `/assistant/conversations/${encodeURIComponent(id)}`) : null;
  }
  summary(period: Period, project_id?: string) { return this.#client.request<Summary>('GET', '/stats/summary', { query: { ...period, compare: true, project_id } }); }
  timeline(period: Period, interval: Interval, project_id?: string) { return this.#client.request<Timeline>('GET', '/stats/timeline', { query: { ...period, interval, project_id } }); }
  breakdown(period: Period, by: Dimension, project_id?: string) { return this.#client.request<Breakdown>('GET', '/stats/breakdown', { query: { ...period, by, project_id } }); }
  projects(archived = false) { return this.list<Project>('/projects', { archived, limit: 100 }); }
  async project(id: string) {
    const to = this.currentDate();
    const query = { from: addDays(to, -29), to };
    const path = `/projects/${encodeURIComponent(id)}`;
    const [project, branches, files] = await Promise.all([
      this.#client.request<Project>('GET', path),
      this.#client.request<Page<Branch>>('GET', `${path}/branches`, { query }),
      this.#client.request<Page<ProjectFile>>('GET', `${path}/files`, { query }),
    ]);
    return { project, branches: branches.data, files: files.data };
  }
  renameProject(id: string, name: string) { return this.#client.request<Project>('PATCH', `/projects/${encodeURIComponent(id)}`, { body: { name } }); }
  aiSummary(period: Period) { return this.#client.aiSummary(period); }
  aiCosts(period: Period, by: AiCosts['by']) { return this.#client.aiCosts(period, by); }
  async sessions(period: Period) { return (await this.#client.aiSessions(period)).data; }
  async goals() {
    const [{ data }, today] = await Promise.all([this.#client.goals(), this.#client.today()]);
    return data.map((goal) => ({ ...goal, progress: today.goals.find((progress) => progress.goal_id === goal.id) ?? null }));
  }
  async createGoal(input: GoalInput) { await this.#client.request<Goal>('POST', '/goals', { body: input }); }
  async deleteGoal(id: string) { await this.#client.request<void>('DELETE', `/goals/${encodeURIComponent(id)}`); }
  settings() { return this.#client.request<Settings>('GET', '/me/settings'); }
  updateSettings(patch: Partial<Settings>) { return this.#client.request<Settings>('PATCH', '/me/settings', { body: patch }); }
  privacy() { return this.#client.request<Privacy>('GET', '/me/privacy'); }
  updatePrivacy(patch: Partial<Privacy>) { return this.#client.request<Privacy>('PATCH', '/me/privacy', { body: patch }); }
  async team(period: Period, id?: string, dashboardId?: string) {
    const teams = await this.list<Team>('/teams');
    const team = teams.find((item) => item.id === id) ?? teams[0];
    if (!team) return null;
    const path = `/teams/${encodeURIComponent(team.id)}`;
    // Une équipe neuve n'a pas encore de budget ni de tableau.
    const orNull = <T>(request: Promise<T>) => request.catch((cause: unknown) => { if (cause instanceof ApiError && cause.status === 404) return null; throw cause; });
    const [dashboards, budget, consent] = await Promise.all([
      this.list<TeamDashboard>(`${path}/dashboards`),
      orNull(this.#client.request<AiBudget>('GET', `${path}/ai/budget`)),
      this.#client.request<Consent>('GET', `${path}/consent`),
    ]);
    const dashboard = dashboards.find((item) => item.id === dashboardId) ?? dashboards[0] ?? null;
    const stats = dashboard ? await this.#client.request<TeamStats>('GET', `${path}/dashboards/${encodeURIComponent(dashboard.id)}/stats`, { query: { ...period } }) : null;
    return { teams, team, dashboards, dashboard, stats, budget, consent };
  }
  updateConsent(teamId: string, consent: Consent) {
    const { project_ids, share_human_time, share_agent_time, share_ai_cost } = consent;
    return this.#client.request<Consent>('PUT', `/teams/${encodeURIComponent(teamId)}/consent`, { body: { project_ids, share_human_time, share_agent_time, share_ai_cost } });
  }
  approveDevice(userCode: string, approve: boolean) { return this.#client.request<void>('POST', '/auth/device/approve', { body: { user_code: userCode, approve } }); }

  async ask(question: string, handlers: AnswerHandlers, signal: AbortSignal) {
    this.#conversationId ??= (await this.#client.request<{ id: string }>('POST', '/assistant/conversations', { body: {} })).id;
    const response = await fetch(`/api/proxy/api/v1/assistant/conversations/${encodeURIComponent(this.#conversationId)}/messages`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' }, body: JSON.stringify({ content: question }), signal,
    });
    if (!response.ok || !response.body) throw await toApiError(response);
    for await (const { event, data } of readEvents(response.body)) {
      if (event === 'delta') handlers.onDelta((JSON.parse(data) as { text: string }).text);
      else if (event === 'evidence') handlers.onEvidence(JSON.parse(data) as Evidence);
      else if (event === 'error') throw new Error((JSON.parse(data) as { detail?: string }).detail ?? t('L’assistant n’a pas pu répondre.'));
      else if (event === 'done') return;
    }
  }
}

/** Lit un flux text/event-stream, même quand un événement arrive en plusieurs morceaux. */
export async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<{ event: string; data: string }> {
  const reader = body.pipeThrough(new TextDecoderStream() as unknown as TransformStream<Uint8Array, string>).getReader();
  let buffer = '';
  while (true) {
    const { value, done } = await reader.read();
    buffer = (buffer + (value ?? '')).replaceAll('\r\n', '\n');
    let end: number;
    while ((end = buffer.indexOf('\n\n')) >= 0) {
      const lines = buffer.slice(0, end).split('\n');
      buffer = buffer.slice(end + 2);
      const event = lines.find((line) => line.startsWith('event:'))?.slice(6).trim() ?? 'message';
      const data = lines.filter((line) => line.startsWith('data:')).map((line) => line.slice(5).trimStart()).join('\n');
      if (data) yield { event, data };
    }
    if (done) return;
  }
}
