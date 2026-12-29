import {
  addDays, DEMO_TODAY, demoAiCosts, demoAiSummary, demoBranches, demoBreakdown, demoBudget, demoConsent, demoFiles, demoGoalProgress, demoGoals, demoPrivacy,
  demoProjects, demoSessions, demoSettings, demoSummary, demoTeam, demoTeamStats, demoTimeline, demoToday, formatDuration, formatUsd, TickwiseClient, toApiError,
  type AiBudget, type AiCosts, type AiSession, type AiSummary, type Branch, type Breakdown, type Consent, type Dimension, type Evidence, type Goal, type GoalInput,
  type GoalProgress, type Interval, type Page, type Period, type Privacy, type Project, type ProjectFile, type Settings, type Summary, type Team, type TeamStats,
  type Timeline, type Today,
} from '@tickwise/core';

export type GoalWithProgress = Goal & { progress: GoalProgress | null };
export interface TeamView { team: Team; stats: TeamStats | null; budget: AiBudget; consent: Consent }
export interface AnswerHandlers { onDelta(text: string): void; onEvidence(evidence: Evidence): void }

/** Tout ce que l'interface sait lire et modifier. Deux versions : démonstration et vraie API. */
export interface Source {
  currentDate(): string;
  today(): Promise<Today>;
  summary(period: Period): Promise<Summary>;
  timeline(period: Period, interval: Interval): Promise<Timeline>;
  breakdown(period: Period, by: Dimension): Promise<Breakdown>;
  projects(): Promise<Project[]>;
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
  team(period: Period): Promise<TeamView | null>;
  updateConsent(teamId: string, consent: Consent): Promise<Consent>;
  ask(question: string, handlers: AnswerHandlers, signal: AbortSignal): Promise<void>;
  approveDevice(userCode: string, approve: boolean): Promise<void>;
}

export class DemoSource implements Source {
  #goals = structuredClone(demoGoals);
  #settings = { ...demoSettings };
  #privacy = structuredClone(demoPrivacy);
  #consent = structuredClone(demoConsent);
  #names = new Map<string, string>();

  currentDate() { return DEMO_TODAY; }
  async today() { return demoToday(); }
  async summary({ from, to }: Period) { return demoSummary(from, to); }
  async timeline({ from, to }: Period, interval: Interval) { return demoTimeline(from, to, interval); }
  async breakdown({ from, to }: Period, by: Dimension) {
    const result = demoBreakdown(from, to, by);
    return { ...result, items: result.items.map((item) => ({ ...item, label: this.#names.get(item.key) ?? item.label })) };
  }
  async projects() { return demoProjects().map((project) => ({ ...project, name: this.#names.get(project.id) ?? project.name })); }
  async project(id: string) {
    const project = (await this.projects()).find((candidate) => candidate.id === id);
    if (!project) throw new Error('Ce projet n’existe pas.');
    return { project, branches: demoBranches(id), files: demoFiles(id) };
  }
  async renameProject(id: string, name: string) {
    this.#names.set(id, name);
    return (await this.project(id)).project;
  }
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
  async team({ from, to }: Period) { return { team: demoTeam, stats: demoTeamStats(from, to), budget: demoBudget, consent: this.#consent }; }
  async updateConsent(_teamId: string, consent: Consent) { return (this.#consent = consent); }
  async approveDevice() {}

  /** Réponses calculées sur les données de démonstration, sans modèle d'IA. */
  async ask(question: string, { onDelta, onEvidence }: AnswerHandlers, signal: AbortSignal) {
    const to = DEMO_TODAY;
    const from = addDays(to, -6);
    const text = question.toLowerCase();
    let answer: string;
    if (/co[uû]t|cher|budget|d[ée]pens|\$/.test(text)) {
      const costs = demoAiCosts(from, to, 'project');
      const first = costs.items[0];
      answer = `Sur 7 jours, tes agents ont coûté environ ${formatUsd(costs.total_usd)}. Le projet le plus cher est ${first?.label}, avec ${formatUsd(first?.cost_usd ?? 0)}. C’est une estimation à partir des tokens.`;
      onEvidence({ tool: 'get_ai_costs', from, to, filters: { by: 'project' }, result: Object.fromEntries(costs.items.map((item) => [item.label, formatUsd(item.cost_usd)])) });
    } else if (/standup|r[ée]sum|aujourd|jour/.test(text)) {
      const today = demoToday();
      answer = `Aujourd’hui : ${formatDuration(today.totals.human_seconds)} de code, surtout sur ${today.projects[0]?.label} (${today.current_project?.branch}). Tes agents ont travaillé ${formatDuration(today.totals.agent_seconds)}, dont une session encore active.`;
      onEvidence({ tool: 'get_today', from: to, to, filters: {}, result: Object.fromEntries(today.projects.map((item) => [item.label, formatDuration(item.human_seconds)])) });
    } else {
      const summary = demoSummary(from, to);
      const projects = demoBreakdown(from, to, 'project').items;
      answer = `Sur 7 jours, tu as codé ${formatDuration(summary.totals.human_seconds)}. ${projects[0]?.label} a pris ${formatDuration(projects[0]?.human_seconds ?? 0)}, puis ${projects[1]?.label} ${formatDuration(projects[1]?.human_seconds ?? 0)}.`;
      onEvidence({ tool: 'get_summary', from, to, filters: { by: 'project' }, result: Object.fromEntries(projects.map((item) => [item.label, formatDuration(item.human_seconds)])) });
    }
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
  summary(period: Period) { return this.#client.summary(period); }
  timeline(period: Period, interval: Interval) { return this.#client.timeline(period, interval); }
  breakdown(period: Period, by: Dimension) { return this.#client.breakdown(period, by); }
  async projects() { return (await this.#client.request<Page<Project>>('GET', '/projects', { query: { archived: false, limit: 100 } })).data; }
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
  async team(period: Period) {
    const team = (await this.#client.request<Page<Team>>('GET', '/teams')).data[0];
    if (!team) return null;
    const path = `/teams/${encodeURIComponent(team.id)}`;
    const [dashboards, budget, consent] = await Promise.all([
      this.#client.request<Page<{ id: string }>>('GET', `${path}/dashboards`),
      this.#client.request<AiBudget>('GET', `${path}/ai/budget`),
      this.#client.request<Consent>('GET', `${path}/consent`),
    ]);
    const dashboard = dashboards.data[0];
    const stats = dashboard ? await this.#client.request<TeamStats>('GET', `${path}/dashboards/${encodeURIComponent(dashboard.id)}/stats`, { query: { ...period } }) : null;
    return { team, stats, budget, consent };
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
      else if (event === 'error') throw new Error((JSON.parse(data) as { detail?: string }).detail ?? 'L’assistant n’a pas pu répondre.');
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
