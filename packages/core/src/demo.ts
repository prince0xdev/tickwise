/** Sample data that agrees with itself: every total is the sum of what is shown. */
import { words, t } from './locale.ts';
import { addDays } from './format.ts';
import type { RuleSample } from './rules.ts';
import type {
  AiCosts, AiSession, AiSummary, Branch, Breakdown, BreakdownItem, Consent, Dimension, Goal, GoalProgress, Interval, Privacy, Project, ProjectFile,
  Settings, Summary, Team, TeamDashboard, TeamStats, AiBudget, TimeSpan, Timeline, TimelinePoint, Today, Tokens, Totals,
} from './types.ts';

export const DEMO_TODAY = '2026-12-29';
export const DEMO_NOW = '2026-12-29T17:20:00+01:00';
const OFFSET = '+01:00';

// Minutes per quarter hour, from 8:00 to 20:00.
const DAY_HUMAN = [0, 0, 0, 11, 12, 15, 15, 14, 15, 13, 9, 0, 4, 12, 15, 15, 11, 0, 0, 0, 0, 0, 3, 10, 14, 15, 12, 8, 0, 0, 6, 13, 15, 9, 6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const DAY_AGENT = [0, 0, 0, 0, 0, 4, 9, 12, 6, 0, 0, 0, 0, 8, 15, 13, 5, 2, 0, 0, 0, 0, 0, 0, 6, 14, 15, 11, 7, 0, 0, 5, 12, 13, 8, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
// Minutes per day. The last one is DEMO_TODAY.
const MONTH_HUMAN = [262, 241, 305, 198, 0, 74, 284, 316, 251, 229, 187, 42, 0, 291, 334, 276, 248, 205, 0, 88, 262, 310, 368, 305, 288, 60, 96, 270, 321, 272];
const MONTH_AGENT = [96, 110, 131, 72, 0, 20, 124, 152, 118, 97, 81, 12, 0, 140, 171, 133, 120, 84, 0, 31, 128, 166, 190, 158, 144, 18, 40, 122, 181, 167];
const USD_PER_AGENT_MINUTE = 0.028;

const PROJECTS = [
  { id: '0193f0a2-0000-7000-8000-000000000001', name: 'tickwise', branch: 'feat/ai-sessions', human: 0.52, agent: 0.57, color: '#6a5acd', repo: 'studio/tickwise' },
  { id: '0193f0a2-0000-7000-8000-000000000002', name: 'boutique-api', branch: 'main', human: 0.27, agent: 0.29, color: '#1f9d6b', repo: 'studio/boutique-api' },
  { id: '0193f0a2-0000-7000-8000-000000000003', name: 'portfolio', branch: 'redesign', human: 0.14, agent: 0.14, color: '#d99a00', repo: null },
  { id: '0193f0a2-0000-7000-8000-000000000004', name: 'dotfiles', branch: 'main', human: 0.07, agent: 0, color: '#7a7c72', repo: null },
] as const;

const SHARES: Record<Exclude<Dimension, 'project'>, [string, number, number][]> = words({
  language: [['TypeScript', 0.44, 0.52], ['PHP', 0.31, 0.3], ['SQL', 0.16, 0.12], ['Markdown', 0.09, 0.06]],
  editor: [['VS Code', 0.86, 0.4], ['Terminal', 0.14, 0.6]],
  machine: [['macbook-studio', 0.78, 0.9], ['pc-bureau', 0.22, 0.1]],
  branch: [['feat/ai-sessions', 0.46, 0.55], ['main', 0.4, 0.31], ['redesign', 0.14, 0.14]],
  file: [['src/widgets/today.ts', 0.38, 0.4], ['app/Http/HeartbeatController.php', 0.34, 0.38], ['README.md', 0.28, 0.22]],
  category: [['coding', 0.68, 0.9], ['debugging', 0.18, 0.06], ['code_reviewing', 0.14, 0.04]],
});

/** Splits a whole total without losing a second to rounding. */
export function splitTotal(total: number, shares: readonly number[]): number[] {
  const parts = shares.map((share) => Math.round(total * share));
  parts[0] = (parts[0] ?? 0) + total - parts.reduce((sum, part) => sum + part, 0);
  return parts;
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const dayIndex = (date: string) => MONTH_HUMAN.length - 1 - Math.round((Date.parse(`${DEMO_TODAY}T12:00Z`) - Date.parse(`${date}T12:00Z`)) / 86_400_000);
const daysBetween = (from: string, to: string) => {
  const days: string[] = [];
  for (let day = from; day <= to && days.length < 400; day = addDays(day, 1)) days.push(day);
  return days;
};
const minutesOn = (date: string) => ({ human: MONTH_HUMAN[dayIndex(date)] ?? 0, agent: MONTH_AGENT[dayIndex(date)] ?? 0 });

function totalsFor(from: string, to: string): Totals {
  const days = daysBetween(from, to).map(minutesOn);
  const human = sum(days.map((day) => day.human));
  const agent = sum(days.map((day) => day.agent));
  return {
    human_seconds: human * 60, agent_seconds: agent * 60, agent_wall_seconds: Math.round(agent * 0.8) * 60,
    ai_cost_usd: Math.round(agent * USD_PER_AGENT_MINUTE * 100) / 100,
  };
}

function scale(totals: Totals, human: number, agent: number): Totals {
  return {
    human_seconds: Math.round(totals.human_seconds * human), agent_seconds: Math.round(totals.agent_seconds * agent),
    agent_wall_seconds: Math.round(totals.agent_wall_seconds * agent), ai_cost_usd: Math.round(totals.ai_cost_usd * agent * 100) / 100,
  };
}

function items(rows: readonly (readonly [string, string, number, number])[], totals: Totals): BreakdownItem[] {
  const human = splitTotal(totals.human_seconds, rows.map((row) => row[2]));
  const agent = splitTotal(totals.agent_seconds, rows.map((row) => row[3]));
  return rows.map(([key, label], index) => ({
    key, label, human_seconds: human[index] ?? 0, agent_seconds: agent[index] ?? 0,
    share: totals.human_seconds ? (human[index] ?? 0) / totals.human_seconds : 0,
  }));
}

function tokensFor(cost: number): Tokens {
  return { input: Math.round(cost * 41_000), output: Math.round(cost * 9_200), cache_read: Math.round(cost * 310_000), cache_write: Math.round(cost * 22_000) };
}

export const demoSettings: Settings = { timezone: 'Africa/Porto-Novo', locale: 'en', idle_timeout_minutes: 15, week_start: 'monday', currency: 'USD' };
export const demoPrivacy: Privacy = { hide_file_names: false, hide_folder_names: false, hide_branch_names: false, hide_project_names: false, include: [], exclude: ['/node_modules/'] };

/** Spreads a day's minutes over the quarter hours of the typical day, never above 15 min per quarter hour. */
function spread(minutes: number, shape: readonly number[]): number[] {
  const scaled = shape.map((value) => Math.min(15, Math.floor((value * minutes) / sum(shape))));
  let rest = minutes - sum(scaled);
  for (const only of [true, false]) for (let index = 4; index < scaled.length && rest > 0; index += 1) {
    if (only && !shape[index]) continue;
    const more = Math.min(15 - scaled[index]!, rest);
    scaled[index]! += more; rest -= more;
  }
  return scaled;
}

/** A project's share of each total. Without a project, everything counts. */
const partOf = (projectId?: string) => {
  if (!projectId) return { human: 1, agent: 1 };
  return PROJECTS.find((project) => project.id === projectId) ?? { human: 0, agent: 0 };
};

/** Groups days by week (Monday) or month, so a long period stays readable. */
export function groupDays(points: readonly TimelinePoint[], interval: Interval): TimelinePoint[] {
  if (interval !== 'week' && interval !== 'month') return [...points];
  const groups: (TimelinePoint & { key: string })[] = [];
  for (const point of points) {
    const day = point.start.slice(0, 10);
    const key = interval === 'month' ? day.slice(0, 7) : addDays(day, -((new Date(`${day}T12:00Z`).getUTCDay() + 6) % 7));
    const open = groups.at(-1);
    if (open?.key === key) { open.end = point.end; open.human_seconds += point.human_seconds; open.agent_seconds += point.agent_seconds; } else groups.push({ ...point, key });
  }
  return groups.map(({ key: _, ...point }) => point);
}

export function demoTimeline(from: string, to: string, interval: Interval, projectId?: string): Timeline {
  const part = partOf(projectId);
  if (interval === '15m') {
    const start = Date.parse(`${to}T08:00:00${OFFSET}`);
    const { human, agent } = minutesOn(to);
    const mine = spread(human, DAY_HUMAN), theirs = spread(agent, DAY_AGENT);
    return {
      interval,
      points: mine.map((minutes, index): TimelinePoint => ({
        start: new Date(start + index * 900_000).toISOString(), end: new Date(start + (index + 1) * 900_000).toISOString(),
        human_seconds: Math.round(minutes * 60 * part.human), agent_seconds: Math.round((theirs[index] ?? 0) * 60 * part.agent),
      })),
    };
  }
  const days = daysBetween(from, to).map((day) => {
    const minutes = minutesOn(day);
    return { start: `${day}T00:00:00${OFFSET}`, end: `${addDays(day, 1)}T00:00:00${OFFSET}`, human_seconds: Math.round(minutes.human * 60 * part.human), agent_seconds: Math.round(minutes.agent * 60 * part.agent) };
  });
  return { interval: interval === 'hour' ? 'day' : interval, points: groupDays(days, interval) };
}

/** A day's journal: each block of work, cut when the project changes. The sum is the day's. */
export function demoDurations(day: string): TimeSpan[] {
  const blocks: { start: number; seconds: number }[] = [];
  for (const point of demoTimeline(day, day, '15m').points) {
    if (!point.human_seconds) continue;
    const last = blocks.at(-1), start = Date.parse(point.start);
    if (last && start - (last.start + last.seconds * 1000) < 900_000 && point.human_seconds >= 600) last.seconds += point.human_seconds;
    else blocks.push({ start: last ? Math.max(last.start + last.seconds * 1000, start) : start, seconds: point.human_seconds });
  }
  const left = demoBreakdown(day, day, 'project').items.map((item) => ({ name: item.label, seconds: item.human_seconds }));
  const spans: TimeSpan[] = [];
  for (const block of blocks) {
    let { start, seconds } = block;
    while (seconds > 0) {
      const project = left.find((item) => item.seconds > 0);
      if (!project) break;
      const part = Math.min(seconds, project.seconds);
      spans.push({ start: new Date(start).toISOString(), end: new Date(start + part * 1000).toISOString(), seconds: part, project: project.name, category: 'coding', source: 'human' });
      project.seconds -= part; seconds -= part; start += part * 1000;
    }
  }
  if (day === DEMO_TODAY) {
    // A session stays open while the agent waits: its active time is shorter than its duration.
    const sessions = demoSessions().map((session) => ({ ...session, end: session.ended_at ?? new Date(DEMO_NOW).toISOString() }));
    const open = sessions.map((session) => (Date.parse(session.end) - Date.parse(session.started_at)) / 1000);
    const active = totalsFor(day, day).agent_seconds, all = open.reduce((sum, value) => sum + value, 0);
    let left = active;
    sessions.forEach((session, index) => {
      const seconds = index === sessions.length - 1 ? left : Math.round((open[index]! / all) * (active / 60)) * 60;
      left -= seconds;
      spans.push({ start: session.started_at, end: session.end, seconds, project: session.project, category: 'ai_coding', source: 'agent' });
    });
  }
  return spans.sort((a, b) => a.start.localeCompare(b.start));
}

export function demoSummary(from: string, to: string, projectId?: string): Summary {
  const days = daysBetween(from, to);
  const part = partOf(projectId);
  const totals = scale(totalsFor(from, to), part.human, part.agent);
  const active = days.filter((day) => minutesOn(day).human > 0);
  const previousFrom = addDays(from, -days.length);
  return {
    from, to, totals, active_days: active.length,
    daily_average_seconds: active.length ? Math.round(totals.human_seconds / active.length) : 0,
    best_day: active.length ? active.reduce((best, day) => (minutesOn(day).human > minutesOn(best).human ? day : best)) : null,
    previous: dayIndex(previousFrom) >= 0 ? scale(totalsFor(previousFrom, addDays(from, -1)), part.human, part.agent) : null,
  };
}

export function demoBreakdown(from: string, to: string, by: Dimension, projectId?: string): Breakdown {
  const part = partOf(projectId);
  const rows = by === 'project'
    ? PROJECTS.filter((project) => !projectId || project.id === projectId).map((project) => [project.id, project.name, projectId ? 1 : project.human, projectId ? 1 : project.agent] as const)
    : projectId && by === 'branch' ? demoBranches(projectId).map((branch, index, all) => [branch.name, branch.name, BRANCH_SHARES[all.length === 3 ? 'three' : 'two'][index] ?? 0, BRANCH_SHARES[all.length === 3 ? 'three' : 'two'][index] ?? 0] as const)
    : SHARES[by].map(([label, human, agent]) => [label, label, human, agent] as const);
  return { by, items: items(rows, scale(totalsFor(from, to), part.human, part.agent)) };
}
const BRANCH_SHARES = { three: [0.6, 0.28, 0.12], two: [0.84, 0.16] };

export function demoProjects(): Project[] {
  const totals = totalsFor(addDays(DEMO_TODAY, -29), DEMO_TODAY);
  return PROJECTS.map((project, index) => ({
    id: project.id, name: project.name, color: project.color, archived: false, hourly_rate: index === 1 ? 45 : null,
    repository: project.repo ? { id: project.id, provider: 'github', full_name: project.repo, url: `https://github.com/${project.repo}` } : null,
    first_seen_at: '2026-10-04T08:12:00Z', last_seen_at: new Date(Date.parse(DEMO_NOW) - index * 7_400_000).toISOString(),
    totals: scale(totals, project.human, project.agent),
  }));
}

export function demoBranches(projectId: string): Branch[] {
  const project = demoProjects().find((candidate) => candidate.id === projectId);
  const branch = PROJECTS.find((candidate) => candidate.id === projectId)?.branch;
  if (!project || !branch) return [];
  const names = [...new Set([branch, 'main', 'fix/offline-queue'])];
  const shares = BRANCH_SHARES[names.length === 3 ? 'three' : 'two'];
  const human = splitTotal(project.totals.human_seconds, shares);
  const agent = splitTotal(project.totals.agent_seconds, shares);
  return names.map((name, index) => ({ name, human_seconds: human[index] ?? 0, agent_seconds: agent[index] ?? 0, last_seen_at: project.last_seen_at }));
}

export function demoFiles(projectId: string): ProjectFile[] {
  const project = demoProjects().find((candidate) => candidate.id === projectId);
  if (!project) return [];
  const files: [string, string][] = [['src/widgets/today.ts', 'TypeScript'], ['src/collector.ts', 'TypeScript'], ['app/Services/Durations.php', 'PHP'], ['database/schema.sql', 'SQL'], ['README.md', 'Markdown']];
  const shares = [0.34, 0.26, 0.2, 0.12, 0.08];
  const human = splitTotal(project.totals.human_seconds, shares);
  const agent = splitTotal(project.totals.agent_seconds, shares);
  return files.map(([path, language], index) => ({ path, language, human_seconds: human[index] ?? 0, agent_seconds: agent[index] ?? 0 }));
}

/** Only the title is translated: `period: 'day'` is a code of the contract, not a word to show. */
const goal = (id: number, title: { title: string }, input: Pick<Goal, 'metric' | 'direction' | 'target' | 'period'>, projects: string[] = []): Goal => Object.assign(title, {
  id: `0193f0a2-0000-7000-8000-0000000001${String(id).padStart(2, '0')}`, active: true, project_ids: projects, languages: [], created_at: '2026-12-01T09:00:00Z', ...input,
});
export const demoGoals: Goal[] = [
  goal(1, words({ title: 'Code 4 h a day' }), { metric: 'human_time', direction: 'at_least', target: 4 * 3600, period: 'day' }),
  goal(2, words({ title: 'Move tickwise forward 8 h a week' }), { metric: 'human_time', direction: 'at_least', target: 8 * 3600, period: 'week' }, [PROJECTS[0].id]),
  goal(3, words({ title: 'Keep agents under $60 a month' }), { metric: 'ai_cost', direction: 'at_most', target: 60, period: 'month' }),
];

export function demoGoalProgress(target: Goal): GoalProgress {
  const weekday = (new Date(`${DEMO_TODAY}T12:00Z`).getUTCDay() + 6) % 7;
  const start = target.period === 'day' ? DEMO_TODAY : target.period === 'week' ? addDays(DEMO_TODAY, -weekday) : `${DEMO_TODAY.slice(0, 8)}01`;
  const end = target.period === 'day' ? DEMO_TODAY : target.period === 'week' ? addDays(start, 6) : '2026-12-31';
  let totals = totalsFor(start, DEMO_TODAY);
  if (target.project_ids.length) {
    const chosen = PROJECTS.filter((project) => target.project_ids.includes(project.id));
    totals = scale(totals, sum(chosen.map((project) => project.human)), sum(chosen.map((project) => project.agent)));
  }
  // An agent session doesn't know its languages: the filter only applies to your time.
  if (target.languages.length) totals = scale(totals, sum(SHARES.language.filter(([label]) => target.languages.includes(label)).map(([, human]) => human)), 1);
  const value = target.metric === 'human_time' ? totals.human_seconds : target.metric === 'agent_time' ? totals.agent_seconds : totals.ai_cost_usd;
  const ratio = value / target.target;
  return { goal_id: target.id, period_start: start, period_end: end, value, target: target.target, ratio, met: target.direction === 'at_least' ? ratio >= 1 : ratio <= 1 };
}

export function demoToday(): Today {
  const totals = totalsFor(DEMO_TODAY, DEMO_TODAY);
  const week = totalsFor(addDays(DEMO_TODAY, -1), DEMO_TODAY);
  const projects = demoBreakdown(DEMO_TODAY, DEMO_TODAY, 'project').items;
  return {
    date: DEMO_TODAY, totals,
    average_human_seconds: Math.round(sum(MONTH_HUMAN.slice(-8, -1)) / 7) * 60,
    current_project: {
      id: PROJECTS[0].id, name: PROJECTS[0].name, branch: PROJECTS[0].branch,
      today_seconds: projects[0]?.human_seconds ?? 0, week_seconds: Math.round(week.human_seconds * PROJECTS[0].human),
    },
    projects, languages: demoBreakdown(DEMO_TODAY, DEMO_TODAY, 'language').items,
    hours: demoTimeline(DEMO_TODAY, DEMO_TODAY, '15m').points,
    active_ai_sessions: demoSessions().filter((session) => session.status === 'active').length,
    goals: demoGoals.map(demoGoalProgress), updated_at: new Date(DEMO_NOW).toISOString(),
  };
}

const TOOLS = words([['claude_code', 'Claude Code', 0.62], ['codex', 'Codex', 0.27], ['cursor', 'Cursor', 0.11]] as const);
// Neutral names: the sample data doesn't invent a price for a real model.
const MODELS = words([['modele-avance', 'Advanced model', 0.71], ['modele-rapide', 'Fast model', 0.24], ['modele-local', 'Local model', 0.05]] as const);

export function demoAiCosts(from: string, to: string, by: AiCosts['by']): AiCosts {
  const total = totalsFor(from, to).ai_cost_usd;
  const rows: readonly (readonly [string, string, number])[] =
    by === 'project' ? PROJECTS.map((project) => [project.id, project.name, project.agent] as const)
    : by === 'day' ? daysBetween(from, to).map((day) => [day, day, total ? totalsFor(day, day).ai_cost_usd / total : 0] as const)
    : by === 'model' ? MODELS
    : TOOLS;
  const cents = splitTotal(Math.round(total * 100), rows.map((row) => row[2]));
  return {
    by, total_usd: total, estimated: true,
    items: rows.map(([key, label], index) => ({ key, label, cost_usd: (cents[index] ?? 0) / 100, tokens: tokensFor((cents[index] ?? 0) / 100), price_ids: [] })),
  };
}

export function demoSessions(): AiSession[] {
  const rows = [
    ['claude_code', 'tickwise', 'feat/ai-sessions', '16:31', null, 1.12, 214],
    ['codex', 'boutique-api', 'main', '15:48', '16:35', 0.74, 96],
    ['claude_code', 'tickwise', 'feat/ai-sessions', '14:02', '15:10', 1.38, 305],
    ['cursor', 'portfolio', 'redesign', '11:20', '12:14', 0.51, 72],
    ['claude_code', 'boutique-api', 'main', '9:21', '10:15', 0.93, 148],
  ] as const;
  return rows.map(([tool, project, branch, start, end, cost, lines], index) => ({
    id: `0193f0a2-0000-7000-8000-0000000002${String(index).padStart(2, '0')}`, external_id: `demo-${index}`, tool, model: null, project, branch,
    status: end ? 'ended' : 'active', started_at: new Date(`${DEMO_TODAY}T${start.padStart(5, '0')}:00${OFFSET}`).toISOString(),
    ended_at: end ? new Date(`${DEMO_TODAY}T${end.padStart(5, '0')}:00${OFFSET}`).toISOString() : null,
    tokens: tokensFor(cost), cost_usd: cost, lines_changed: lines,
    agent_seconds: (Date.parse(end ? `${DEMO_TODAY}T${end.padStart(5, '0')}:00${OFFSET}` : DEMO_NOW) - Date.parse(`${DEMO_TODAY}T${start.padStart(5, '0')}:00${OFFSET}`)) / 1000,
  }));
}

export function demoAiSummary(from: string, to: string): AiSummary {
  const totals = totalsFor(from, to);
  const minutes = totals.agent_seconds / 60;
  return {
    totals, sessions: Math.max(1, Math.round(minutes / 34)), tokens: tokensFor(totals.ai_cost_usd),
    attribution: { human_lines: Math.round((totals.human_seconds / 60) * 1.9), ai_lines: Math.round(minutes * 5), unknown_lines: Math.round((totals.human_seconds / 60) * 0.35) },
  };
}

export const demoTeam: Team = words({ id: '0193f0a2-0000-7000-8000-000000000301', name: 'Studio', slug: 'studio', role: 'owner', members: 4, created_at: '2026-11-02T09:00:00Z' });
export const demoConsent: Consent = {
  team_id: demoTeam.id, project_ids: [PROJECTS[0].id, PROJECTS[1].id], share_human_time: true, share_agent_time: true, share_ai_cost: false, updated_at: '2026-12-02T09:00:00Z',
};
export const demoBudget: AiBudget = { monthly_limit_usd: 200, spent_usd: 148.6, ratio: 0.743, alert_thresholds: [80, 100] };

export function demoTeamStats(from: string, to: string): TeamStats {
  const mine = totalsFor(from, to);
  const totals = { ...mine, human_seconds: Math.round((mine.human_seconds * 3.2) / 60) * 60, agent_seconds: Math.round((mine.agent_seconds * 2.6) / 60) * 60 };
  return {
    totals,
    members: items([['1', t('You'), 0.31, 0.38], ['2', 'Camille', 0.28, 0.32], ['3', 'Noah', 0.24, 0.12], ['4', 'Inès', 0.17, 0.18]], totals),
    projects: items([['1', 'boutique-api', 0.56, 0.5], ['2', 'tickwise', 0.44, 0.5]], totals),
    timeline: demoTimeline(from, to, 'day'),
  };
}

/** Sample files, with their time, to show the effect of a rule. */
export function demoSamples(): RuleSample[] {
  return demoProjects().flatMap((project) => demoFiles(project.id).map((file, index) => ({
    entity: index === 1 ? file.path.replace('.ts', '.test.ts') : file.path, project: project.name, branch: demoBranches(project.id)[index % 2]?.name ?? 'main', language: file.language,
    category: 'coding', editor: 'VS Code', seconds: file.human_seconds, heartbeats: Math.round(file.human_seconds / 120),
  })));
}

/** Sample signs of activity for an export: one every two minutes of work. */
export function demoHeartbeats(from: string, to: string): Record<string, unknown>[] {
  return daysBetween(from, to).filter((day) => minutesOn(day).human).flatMap((day) => demoDurations(day).filter((span) => span.source === 'human').flatMap((span) => (
    Array.from({ length: Math.ceil(span.seconds / 120) }, (_, index) => ({ time: new Date(Date.parse(span.start) + index * 120_000).toISOString(), entity: 'src/widgets/today.ts', type: 'file', category: 'coding', project: span.project, language: 'TypeScript', editor: 'VS Code' })))));
}

/** The sample figures seen by a dashboard: its projects, its members, and hidden names if it is anonymous. `names` gives the displayed names of the chosen members. */
export function demoDashboardStats(from: string, to: string, board: Pick<TeamDashboard, 'project_names' | 'member_ids' | 'anonymous'>, names: string[]): TeamStats {
  const plain = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const chosen = names.map(plain);
  const all = demoTeamStats(from, to);
  const projects = all.projects.filter((item) => !board.project_names.length || board.project_names.includes(item.label));
  const members = all.members.filter((item) => !board.member_ids.length || chosen.includes(plain(item.label)));
  const sum = (rows: BreakdownItem[], key: 'human_seconds' | 'agent_seconds') => rows.reduce((total, row) => total + row[key], 0);
  const part = (key: 'human_seconds' | 'agent_seconds') => (sum(projects, key) / Math.max(1, sum(all.projects, key))) * (sum(members, key) / Math.max(1, sum(all.members, key)));
  const human = part('human_seconds'), agent = part('agent_seconds');
  const scale = <T extends { human_seconds: number; agent_seconds: number }>(row: T, h = human, a = agent): T => ({ ...row, human_seconds: Math.round(row.human_seconds * h), agent_seconds: Math.round(row.agent_seconds * a) });
  // Each list is brought back to the dashboard's total, so everything adds up.
  const fit = (rows: BreakdownItem[]) => rows.map((row) => scale(row, (human * all.totals.human_seconds) / Math.max(1, sum(rows, 'human_seconds')), (agent * all.totals.agent_seconds) / Math.max(1, sum(rows, 'agent_seconds'))));
  return {
    totals: { ...scale(all.totals), agent_wall_seconds: Math.round(all.totals.agent_wall_seconds * agent), ai_cost_usd: Math.round(all.totals.ai_cost_usd * agent * 100) / 100 },
    timeline: { ...all.timeline, points: all.timeline.points.map((point) => scale(point)) },
    projects: fit(projects), members: board.anonymous ? fit(members).map((member, index) => ({ ...member, key: `anonyme-${index}`, label: t('Member {0}', index + 1) })) : fit(members),
  };
}
