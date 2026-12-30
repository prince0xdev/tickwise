/**
 * Small test server that follows packages/contract/openapi.yaml, without a database.
 *
 *   pnpm dev:api            sample statistics, plus what the extension sends
 *   pnpm dev:api --empty    nothing at first: only the heartbeats it receives count
 *   pnpm dev:api --data X   starts from the sample data in folder X (docs/donnees-de-base.md)
 *
 * Account: demo@tickwise.test / tickwise     API key: tw_test_demo
 * It only listens on 127.0.0.1 and keeps everything in memory. Never put it online.
 */
import { createServer } from 'node:http';
import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { hostname } from 'node:os';
import { pathToFileURL } from 'node:url';
import * as core from '../packages/core/src/index.ts';
import { FRENCH } from './french.mjs';
import { loadSeed, localTime, stableId } from './seed.mjs';
import { fail, hello, painter } from './terminal.mjs';
import { WAKATIME_KEY, WAKATIME_PATH, wakatimeId, wakatimeRoutes, wakatimeSecret } from './mock-wakatime.mjs';

export const ACCOUNT = { email: 'demo@tickwise.test', password: 'tickwise' };
export const DEFAULT_KEY = 'tw_test_demo';
const MAX_BODY = 5 * 1024 * 1024;
const MAX_IMPORT = 200 * 1024 * 1024;
const DAY = 86_400_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEARTBEAT_FIELDS = new Set([
  'id', 'entity', 'type', 'time', 'category', 'project', 'branch', 'language', 'editor', 'machine', 'is_write', 'lines', 'line_number',
  'cursor_position', 'human_lines_changed', 'ai_lines_changed', 'unknown_lines_changed', 'ai_session_id',
]);

/** The permission a key needs for each route, as the contract says. */
const SCOPES = JSON.parse(readFileSync(new URL('../apps/web/content/api.json', import.meta.url), 'utf8')).flatMap(({ routes }) => routes).filter(({ access }) => access.includes(':'))
  .map(({ method, path, access }) => ({ method, scope: access, pattern: new RegExp(`^${path.replaceAll('.', '\\.').replace(/\{\w+\}/g, '[^/]+')}$`), exact: !path.includes('{') }))
  .sort((a, b) => b.exact - a.exact);

class HttpError extends Error {
  constructor(status, code, detail, headers = {}) { super(detail); Object.assign(this, { status, code, headers }); }
}
const invalid = (detail) => new HttpError(422, 'validation_failed', detail);
const notFound = () => new HttpError(404, 'not_found', 'Not found.');

// Each request has its language: the website or the extension sends it in Accept-Language.
const spoken = new AsyncLocalStorage();
core.addFrench(FRENCH);
core.readLocaleFrom(() => spoken.getStore() ?? 'en');

/** @param {{ empty?: boolean, data?: string | null, siteUrl?: string, now?: () => number }} options */
export const createMockApi = (options = {}) => spoken.run('en', () => build(options));

function build({ data = null, empty = data !== null, siteUrl = 'http://localhost:3000', now = Date.now }) {
  const seed = data === null ? null : loadSeed(data, now());
  /** The last totals of each Copilot process. */
  const copilotTotals = new Map();
  /** By session of Claude Code: when it worked, and its last export. */
  const claudeWork = new Map();
  const state = {
    sessions: new Set(), github: new Map(), oauth: new Map(), devices: new Map(), logins: new Map([[ACCOUNT.email, ACCOUNT.password]]), resets: new Map(), verifications: new Set(),
    heartbeats: new Map(), otlp: [], requests: [],
    settings: { ...(seed?.settings ?? core.demoSettings) }, privacy: structuredClone(core.demoPrivacy), consent: structuredClone(core.demoConsent),
    goals: seed?.goals ?? (empty ? [] : structuredClone(core.demoGoals)),
    aiSessions: new Map(seed?.sessions.map((session) => [session.external_id, session])),
    /** Failures on demand for the tests: { status, retryAfter, times }. */
    failure: null,
  };
  let account;
  if (seed?.team) state.consent.project_ids = (seed.team.shared_projects ?? []).map((name) => stableId(`project:${name}`));

  // The sample data is dated from DEMO_TODAY: we shift it to the real day.
  const today = () => core.dayKey(now() / 1000, state.settings.timezone);
  const offset = () => Math.round((Date.parse(today()) - Date.parse(core.DEMO_TODAY)) / DAY);
  const toDemo = (date) => core.addDays(date, -offset());
  const toReal = (value) => JSON.parse(JSON.stringify(value).replace(/\d{4}-\d{2}-\d{2}(?=[T"])/g, (date) => core.addDays(date, offset())));

  const received = (from, to, project) => [...state.heartbeats.values()].filter((beat) => {
    const day = core.dayKey(beat.time, state.settings.timezone);
    return day >= from && day <= to && (!project || projectId(beat.project ?? 'Unknown') === project);
  });
  const secondsOf = (beats) => core.totalSeconds(core.computeDurations(beats, state.settings.idle_timeout_minutes));
  const projectId = (name) => {
    const known = core.demoProjects().find((project) => project.name === name);
    return account.targetOf(known && !empty ? known.id : stableId(`project:${name}`));
  };

  const span = (session) => [Date.parse(session.started_at) / 1000, session.ended_at ? Date.parse(session.ended_at) / 1000 : now() / 1000];
  /** The moments an agent really worked, when its export says so. Otherwise, from the start to the end. */
  const partsOf = (session) => claudeWork.get(session.external_id)?.parts ?? [span(session)];
  const lengthOf = (session) => partsOf(session).reduce((sum, [start, end]) => sum + Math.max(0, end - start), 0);
  /** Calendar time: two agents at the same time count only once. */
  function wallSeconds(sessions) {
    let sum = 0, reached = -Infinity;
    for (const [start, end] of sessions.flatMap(partsOf).sort((a, b) => a[0] - b[0])) {
      sum += Math.max(0, end - Math.max(start, reached));
      reached = Math.max(reached, end);
    }
    return sum;
  }

  const zero = () => ({ human_seconds: 0, agent_seconds: 0, agent_wall_seconds: 0, ai_cost_usd: 0 });
  const ownSessions = (from, to, project) => sessionsBetween(from, to, true).filter((session) => !project || (session.project && projectId(session.project) === project));
  const totals = (from, to, project) => {
    const base = empty ? zero() : core.demoSummary(toDemo(from), toDemo(to), project).totals;
    const sessions = ownSessions(from, to, project);
    for (const session of sessions) { base.agent_seconds += lengthOf(session); base.ai_cost_usd += session.cost_usd; }
    base.agent_wall_seconds += wallSeconds(sessions);
    return { ...base, human_seconds: base.human_seconds + secondsOf(received(from, to, project)) };
  };

  const keyOf = { project: 'project', language: 'language', editor: 'editor', machine: 'machine', branch: 'branch', file: 'entity', category: 'category' };
  function breakdown(from, to, by, project) {
    const items = empty ? [] : core.demoBreakdown(toDemo(from), toDemo(to), by, project).items;
    const field = keyOf[by];
    const seconds = new Map();
    // Each gap goes to the value of the first heartbeat, as for projects.
    for (const duration of core.computeDurations(received(from, to, project).map((beat) => ({ time: beat.time, project: beat[field] ?? 'Unknown' })), state.settings.idle_timeout_minutes)) {
      seconds.set(duration.project, (seconds.get(duration.project) ?? 0) + duration.seconds);
    }
    const itemFor = (label) => {
      let item = items.find((candidate) => candidate.label === label);
      if (!item) items.push(item = { key: by === 'project' ? projectId(label) : label, label, human_seconds: 0, agent_seconds: 0, share: 0 });
      return item;
    };
    for (const [label, value] of seconds) itemFor(label).human_seconds += value;
    // An agent session knows its project and its branch, not its files or its languages.
    if (by === 'project' || by === 'branch') for (const session of ownSessions(from, to, project)) if (session[by]) itemFor(session[by]).agent_seconds += lengthOf(session);
    const list = by === 'project' ? account.fold(items) : items;
    const sum = list.reduce((total, item) => total + item.human_seconds, 0);
    return list
      .map((item) => ({ ...item, share: sum ? item.human_seconds / sum : 0 }))
      .sort((a, b) => b.human_seconds - a.human_seconds);
  }

  /** Empty points. The day goes from 8:00 to 20:00, and widens if some work is earlier or later. */
  function emptyPoints(from, to, interval) {
    const zone = state.settings.timezone;
    const point = (start, end) => ({ start: new Date(start * 1000).toISOString(), end: new Date(end * 1000).toISOString(), human_seconds: 0, agent_seconds: 0 });
    if (interval === '15m') {
      const times = [...received(to, to).map((beat) => beat.time), ...sessionsBetween(to, to, true).flatMap(span)];
      const midnight = localTime(to, '00:00', zone), next = localTime(core.addDays(to, 1), '00:00', zone);
      const first = times.reduce((least, time) => Math.min(least, midnight + Math.floor((time - midnight) / 3600) * 3600), localTime(to, '08:00', zone));
      const last = Math.min(next, times.reduce((most, time) => Math.max(most, midnight + Math.ceil((time - midnight) / 3600) * 3600), localTime(to, '20:00', zone)));
      return Array.from({ length: (last - first) / 900 }, (_, index) => point(first + index * 900, first + (index + 1) * 900));
    }
    const points = [];
    if (interval === 'hour') {
      const last = localTime(core.addDays(to, 1), '00:00', zone);
      for (let time = localTime(from, '00:00', zone); time < last && points.length < 9600; time += 3600) points.push(point(time, time + 3600));
      return points;
    }
    for (let day = from; day <= to && points.length < 400; day = core.addDays(day, 1)) {
      points.push({ ...point(0, 0), start: `${day}T00:00:00${offsetOf(day)}`, end: `${core.addDays(day, 1)}T00:00:00${offsetOf(core.addDays(day, 1))}` });
    }
    return points;
  }
  /** The time zone's offset at midnight, for example "+01:00". */
  function offsetOf(day) {
    const minutes = Math.round((Date.parse(`${day}T00:00:00Z`) / 1000 - localTime(day, '00:00', state.settings.timezone)) / 60);
    const pad = (value) => String(value).padStart(2, '0');
    return `${minutes < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(minutes) / 60))}:${pad(Math.abs(minutes) % 60)}`;
  }

  /** As the contract asks: the days start at local midnight, written in UTC. */
  const inUtc = ({ points, ...rest }) => ({ ...rest, points: points.map((point) => ({ ...point, start: new Date(point.start).toISOString(), end: new Date(point.end).toISOString() })) });

  function timeline(from, to, interval, project) {
    const points = empty || interval === 'hour' ? emptyPoints(from, to, interval) : toReal(core.demoTimeline(toDemo(from), toDemo(to), interval === '15m' ? '15m' : 'day', project)).points;
    if (interval === 'hour' && !empty) for (let day = from; day <= to; day = core.addDays(day, 1)) {
      for (const quarter of toReal(core.demoTimeline(toDemo(day), toDemo(day), '15m', project)).points) {
        const point = points.find(({ start, end }) => start <= quarter.start && quarter.start < end);
        if (point) { point.human_seconds += quarter.human_seconds; point.agent_seconds += quarter.agent_seconds; }
      }
    }
    for (const duration of core.computeDurations(received(from, to, project), state.settings.idle_timeout_minutes)) {
      for (const point of points) {
        const overlap = Math.min(duration.end, Date.parse(point.end) / 1000) - Math.max(duration.start, Date.parse(point.start) / 1000);
        if (overlap > 0) point.human_seconds += overlap;
      }
    }
    for (const session of ownSessions(from, to, project)) {
      for (const [start, end] of partsOf(session)) for (const point of points) {
        const overlap = Math.min(end, Date.parse(point.end) / 1000) - Math.max(start, Date.parse(point.start) / 1000);
        if (overlap > 0) point.agent_seconds += overlap;
      }
    }
    return { interval, points: core.groupDays(points, interval) };
  }

  /** Claude Code doesn't say when a session ends: five minutes without news end it. */
  function shown(session) {
    const last = claudeWork.get(session.external_id)?.last;
    const state = last === undefined ? {} : now() - last > 5 * 60_000 ? { status: 'ended', ended_at: new Date(last).toISOString() } : { status: 'active', ended_at: null };
    return { ...session, ...state, agent_seconds: Math.round(lengthOf({ ...session, ...state })) };
  }

  function sessionsBetween(from, to, receivedOnly = false) {
    const base = empty || receivedOnly ? [] : toReal(core.demoSessions());
    return [...base, ...[...state.aiSessions.values()].map(shown)].filter((session) => {
      const day = core.dayKey(Date.parse(session.started_at) / 1000, state.settings.timezone);
      return day >= from && day <= to;
    });
  }

  function progress(goal) {
    const start = periodStart(goal.period);
    const end = goal.period === 'day' ? today() : goal.period === 'week' ? core.addDays(start, 6) : core.addDays(core.addDays(start, 32).slice(0, 8) + '01', -1);
    let sums = totals(start, today());
    if (goal.project_ids.length) {
      const chosen = breakdown(start, today(), 'project').filter((item) => goal.project_ids.includes(item.key));
      sums = { ...sums, human_seconds: chosen.reduce((sum, item) => sum + item.human_seconds, 0), agent_seconds: chosen.reduce((sum, item) => sum + item.agent_seconds, 0) };
    }
    // An agent session doesn't know its languages: this filter only applies to your time.
    if (goal.languages.length) {
      const chosen = goal.project_ids.length ? goal.project_ids : [undefined];
      const items = chosen.flatMap((project) => breakdown(start, today(), 'language', project)).filter((item) => goal.languages.includes(item.label));
      sums = { ...sums, human_seconds: items.reduce((sum, item) => sum + item.human_seconds, 0) };
    }
    const value = goal.metric === 'human_time' ? sums.human_seconds : goal.metric === 'agent_time' ? sums.agent_seconds : sums.ai_cost_usd;
    const ratio = value / goal.target;
    return { goal_id: goal.id, period_start: start, period_end: end, value, target: goal.target, ratio, met: goal.direction === 'at_least' ? ratio >= 1 : ratio <= 1 };
  }
  function periodStart(period) {
    if (period === 'day') return today();
    if (period === 'month') return `${today().slice(0, 8)}01`;
    const dow = new Date(`${today()}T12:00Z`).getUTCDay();
    return core.addDays(today(), -(state.settings.week_start === 'sunday' ? dow : (dow + 6) % 7));
  }

  function currentProject() {
    const beats = received(today(), today());
    const last = beats.reduce((best, beat) => (!best || beat.time > best.time ? beat : best), null);
    const name = last?.project ?? (empty ? null : 'tickwise');
    if (!name) return null;
    const id = projectId(name);
    const seconds = (from) => breakdown(from, today(), 'project').find((item) => item.key === id)?.human_seconds ?? 0;
    return { id, name: account.nameOf(id) ?? name, branch: last ? last.branch ?? null : 'feat/ai-sessions', today_seconds: seconds(today()), week_seconds: seconds(periodStart('week')) };
  }

  function projects() {
    const from = core.addDays(today(), -29);
    const demo = empty ? [] : toReal(core.demoProjects());
    return account.dress(breakdown(from, today(), 'project').map((item) => {
      const base = demo.find((project) => project.id === item.key);
      const known = seed?.projects.find((project) => projectId(project.name) === item.key);
      const times = [...state.heartbeats.values()].filter((beat) => projectId(beat.project ?? 'Unknown') === item.key).map((beat) => beat.time);
      const own = sessionsBetween(from, today(), true).filter((session) => session.project && projectId(session.project) === item.key);
      const sums = base?.totals ?? zero();
      const stamp = (pickTime) => new Date(times.length ? times.reduce((a, b) => pickTime(a, b)) * 1000 : now()).toISOString();
      return {
        color: known?.color ?? null, archived: false, hourly_rate: known?.hourly_rate ?? null,
        repository: known?.repository ? { id: item.key, provider: 'github', full_name: known.repository, url: `https://github.com/${known.repository}` } : null,
        first_seen_at: stamp(Math.min), last_seen_at: stamp(Math.max), ...base,
        id: item.key, name: item.label, totals: {
          human_seconds: item.human_seconds, agent_seconds: item.agent_seconds, agent_wall_seconds: sums.agent_wall_seconds + wallSeconds(own),
          ai_cost_usd: own.reduce((sum, session) => sum + session.cost_usd, sums.ai_cost_usd),
        },
      };
    }));
  }

  /** A project's branches or files over 30 days, from what was received. */
  function detail(id, field) {
    const from = core.addDays(today(), -29);
    const beats = received(from, today()).filter((beat) => projectId(beat.project ?? 'Unknown') === id);
    const rows = new Map();
    const rowFor = (name) => rows.get(name) ?? rows.set(name, { human_seconds: 0, agent_seconds: 0, last: 0 }).get(name);
    for (const beat of beats) { const row = rowFor(beat[field] ?? 'Unknown'); row.last = Math.max(row.last, beat.time); row.language = beat.language ?? null; }
    for (const part of core.computeDurations(beats.map((beat) => ({ time: beat.time, project: beat[field] ?? 'Unknown' })), state.settings.idle_timeout_minutes)) rowFor(part.project).human_seconds += part.seconds;
    if (field === 'branch') for (const session of sessionsBetween(from, today(), true)) if (session.project && session.branch && projectId(session.project) === id) {
      const row = rowFor(session.branch);
      row.agent_seconds += lengthOf(session); row.last = Math.max(row.last, span(session)[1]);
    }
    return [...rows].sort((a, b) => b[1].human_seconds - a[1].human_seconds).map(([name, { last, language, ...seconds }]) => (
      field === 'branch' ? { name, ...seconds, last_seen_at: new Date(last * 1000).toISOString() } : { path: name, language, ...seconds }));
  }

  function costs(from, to, by) {
    const items = new Map();
    if (by === 'day') for (let day = from; day <= to && items.size < 400; day = core.addDays(day, 1)) items.set(day, { key: day, label: day, cost_usd: 0, tokens: { input: 0, output: 0, cache_read: 0, cache_write: 0 }, price_ids: [] });
    for (const session of sessionsBetween(from, to, true)) {
      const label = by === 'project' ? session.project ?? 'Unknown' : by === 'tool' ? TOOL_NAMES[session.tool] ?? session.tool
        : by === 'day' ? core.dayKey(span(session)[0], state.settings.timezone) : session.model ?? 'Unknown model';
      const key = by === 'project' ? projectId(label) : by === 'tool' ? session.tool : label;
      const item = items.get(key) ?? items.set(key, { key, label, cost_usd: 0, tokens: { input: 0, output: 0, cache_read: 0, cache_write: 0 }, price_ids: [] }).get(key);
      item.cost_usd += session.cost_usd;
      for (const kind of Object.keys(item.tokens)) item.tokens[kind] += session.tokens[kind] ?? 0;
    }
    const list = [...items.values()];
    if (by !== 'day') list.sort((a, b) => b.cost_usd - a.cost_usd);
    return { by, total_usd: list.reduce((sum, item) => sum + item.cost_usd, 0), estimated: true, items: list };
  }

  /** The team of the sample data: your shared time, plus typical days for the others from Monday to Friday. */
  function teamStats(from, to) {
    const mates = seed.team.members ?? [];
    const shared = seed.team.shared_projects ?? [];
    const mine = breakdown(from, to, 'project').filter((item) => shared.includes(item.label));
    const total = (items, field) => items.reduce((sum, item) => sum + item[field], 0);
    const points = timeline(from, to, 'day').points.map((point) => {
      const day = point.start.slice(0, 10);
      const own = breakdown(day, day, 'project').filter((item) => shared.includes(item.label));
      const works = day <= today() && ![0, 6].includes(new Date(`${day}T12:00Z`).getUTCDay());
      return { ...point, works, human_seconds: total(own, 'human_seconds') + (works ? total(mates, 'human_minutes') * 60 : 0), agent_seconds: total(own, 'agent_seconds') + (works ? total(mates, 'agent_minutes') * 60 : 0) };
    });
    const days = points.filter((point) => point.works).length;
    const row = (key, human_seconds, agent_seconds) => ({ key, label: key, human_seconds, agent_seconds, share: 0 });
    const members = [row('You', total(mine, 'human_seconds'), total(mine, 'agent_seconds')), ...mates.map((mate) => row(mate.name, mate.human_minutes * 60 * days, mate.agent_minutes * 60 * days))];
    const projects = shared.map((name) => {
      const own = mine.filter((item) => item.label === name), others = mates.filter((mate) => mate.project === name);
      return row(name, total(own, 'human_seconds') + total(others, 'human_minutes') * 60 * days, total(own, 'agent_seconds') + total(others, 'agent_minutes') * 60 * days);
    });
    const human = total(members, 'human_seconds');
    const withShare = (items) => items.map((item) => ({ ...item, share: human ? item.human_seconds / human : 0 }));
    const sums = totals(from, to);
    return {
      totals: { ...sums, human_seconds: human, agent_seconds: total(members, 'agent_seconds') }, members: withShare(members), projects: withShare(projects),
      timeline: { interval: 'day', points: points.map(({ works, ...point }) => point) },
    };
  }

  function acceptHeartbeat(beat) {
    const id = String(beat?.id ?? '');
    const reject = (error) => ({ id, status: 'rejected', error });
    if (!UUID.test(id)) return reject('The identifier must be a UUID.');
    if (state.heartbeats.has(id)) return { id, status: 'duplicate' };
    if (typeof beat.entity !== 'string' || !beat.entity || beat.entity.length > 2048) return reject('Le champ entity est invalide.');
    if (!['file', 'app', 'domain'].includes(beat.type)) return reject('Le champ type est invalide.');
    if (typeof beat.time !== 'number' || !Number.isFinite(beat.time)) return reject('Le champ time est invalide.');
    // The test server is stricter than the contract: an unknown field could contain code.
    const extra = Object.keys(beat).find((key) => !HEARTBEAT_FIELDS.has(key));
    if (extra) return reject(`Champ inconnu : ${extra}.`);
    state.heartbeats.set(id, beat);
    return { id, status: 'accepted' };
  }

  /** The journal: blocks of work and agent sessions, oldest first. */
  function durations(from, to) {
    const spans = [];
    if (!empty) for (let day = from, count = 0; day <= to && count < 62; day = core.addDays(day, 1), count += 1) spans.push(...toReal(core.demoDurations(toDemo(day))));
    for (const part of core.computeDurations(received(from, to), state.settings.idle_timeout_minutes)) if (part.seconds > 0) {
      spans.push({ start: new Date(part.start * 1000).toISOString(), end: new Date(part.end * 1000).toISOString(), seconds: Math.round(part.seconds), project: part.project ?? null, category: 'coding', source: 'human' });
    }
    for (const session of sessionsBetween(from, to, true)) {
      const [start, end] = span(session);
      spans.push({ start: session.started_at, end: new Date(end * 1000).toISOString(), seconds: Math.round(lengthOf(session)), project: session.project, category: 'ai_coding', source: 'agent' });
    }
    return spans.sort((a, b) => a.start.localeCompare(b.start));
  }

  /** Activity received, grouped by file, for a rule's preview. */
  function samples() {
    if (!empty) return core.demoSamples();
    const groups = new Map();
    const keyFor = (beat) => JSON.stringify([beat.entity, beat.project ?? null, beat.branch ?? null, beat.language ?? null, beat.category ?? 'coding', beat.editor ?? null]);
    for (const beat of state.heartbeats.values()) groups.set(keyFor(beat), (groups.get(keyFor(beat)) ?? 0) + 1);
    const seconds = new Map();
    for (const part of core.computeDurations([...state.heartbeats.values()].map((beat) => ({ time: beat.time, project: keyFor(beat) })), state.settings.idle_timeout_minutes)) seconds.set(part.project, (seconds.get(part.project) ?? 0) + part.seconds);
    return [...groups].map(([key, heartbeats]) => {
      const [entity, project, branch, language, category, editor] = JSON.parse(key);
      return { entity, project, branch, language, category, editor, heartbeats, seconds: Math.round(seconds.get(key) ?? 0) };
    }).sort((a, b) => b.seconds - a.seconds);
  }

  /** The first day with activity, for the "all time" figures. */
  const firstDay = () => [...state.heartbeats.values()].reduce((first, beat) => { const day = core.dayKey(beat.time, state.settings.timezone); return day < first ? day : first; }, empty ? today() : core.addDays(today(), -59));

  /** Takes in a WakaTime export. The identifier comes from the content: importing twice counts only once. */
  function importWakatime(raw) {
    const text = raw.toString('utf8');
    let file;
    try { file = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch { throw invalid('This file isn’t a WakaTime export in JSON.'); }
    if (!Array.isArray(file.days)) throw invalid('This file isn’t a WakaTime export in JSON.');
    for (const { heartbeats = [] } of file.days) for (const beat of heartbeats) {
      const read = core.readWakatimeHeartbeat(beat);
      if (read) acceptHeartbeat({ id: wakatimeId(read), ...read });
    }
  }

  const summaryOf = ({ from, to }, project, compare = true) => {
    const days = timeline(from, to, 'day', project).points.filter((point) => point.human_seconds > 0);
    const sums = totals(from, to, project);
    const length = Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
    const before = compare && (empty || length <= 15) ? totals(core.addDays(from, -length), core.addDays(from, -1), project) : null;
    return {
      from, to, totals: sums, active_days: days.length, daily_average_seconds: days.length ? Math.round(sums.human_seconds / days.length) : 0,
      best_day: days.length ? days.reduce((best, point) => (point.human_seconds > best.human_seconds ? point : best)).start.slice(0, 10) : null,
      previous: before && (before.human_seconds || before.agent_seconds) ? before : null,
    };
  };

  account = new core.Account({
    now, today, siteUrl, apiUrl: () => `http://127.0.0.1:${server.address()?.port ?? 8000}`,
    projects, files: (id) => (empty ? detail(id, 'entity') : core.demoFiles(id)), summary: (period, project) => summaryOf(period, project, false), breakdown: ({ from, to }, by, project) => ({ by, items: breakdown(from, to, by, project) }),
    timeline: ({ from, to }, interval) => timeline(from, to, interval), durations: ({ from, to }) => durations(from, to), samples,
    heartbeats: ({ from, to }) => [...(empty ? [] : toReal(core.demoHeartbeats(toDemo(from), toDemo(to)))), ...received(from, to)],
    importFile: importWakatime,
    fonts: async () => { const read = (name) => readFile(new URL(`../packages/core/fonts/arimo-${name}.ttf`, import.meta.url)); return { regular: await read('regular'), bold: await read('bold') }; },
    deletePeriod: ({ from, to }) => { const list = received(from, to); for (const beat of list) state.heartbeats.delete(beat.id); return list.length; },
    applyRules: (rules, from = '0000-01-01', to = '9999-12-31') => {
      for (const beat of received(from, to)) {
        const next = core.applyRules(rules, beat);
        if (next) state.heartbeats.set(beat.id, next); else state.heartbeats.delete(beat.id);
      }
    },
  });
  account.addKey('Test key', [...core.SCOPES], DEFAULT_KEY, null, '0193f0a2-0000-7000-8000-000000000501');
  account.addKey('WakaTime tools', core.WAKATIME_SCOPES, WAKATIME_KEY, null, '0193f0a2-0000-7000-8000-000000000502');

  for (const beat of seed?.heartbeats ?? []) {
    const result = acceptHeartbeat(beat);
    if (result.status !== 'accepted') throw new Error(`Sample data refused: ${result.error ?? result.status} (${beat.entity})`);
  }

  // The account's examples start from the projects: they come after the sample data.
  if (seed || !empty) account.fill();
  if (!empty || seed?.team) account.seedTeam({ ...core.demoTeam, ...(seed?.team && { name: seed.team.name }) }, seed?.team ? (seed.team.members ?? []).map((member) => member.name) : ['Camille', 'Noah', 'Inès'], seed?.team?.shared_projects ?? ['boutique-api', 'tickwise'], { ...core.demoBudget, ...seed?.team?.budget });

  const openSession = () => {
    const token = `twsess_${randomBytes(24).toString('hex')}`;
    state.sessions.add(token);
    return { access_token: token, token_type: 'Bearer', expires_at: new Date(now() + 7 * DAY).toISOString(), user: account.user };
  };
  /* Tokens of the apps the person accepted. They stop with the access itself. */
  const grantOf = (entry) => account.grants.find((grant) => grant.id === entry.grantId);
  const forget = (grantId) => { for (const [token, entry] of state.oauth) if (entry.grantId === grantId) state.oauth.delete(token); };
  const appOf = (form) => {
    const app = account.apps.find((item) => item.client_id === form.get('client_id'));
    if (!app || (app.confidential && account.appSecrets.get(app.id) !== form.get('client_secret'))) throw invalid('This app is unknown, or its secret is wrong.');
    return app;
  };
  const giveTokens = (appId, grantId) => {
    const grant = grantOf({ grantId });
    if (!grant) throw invalid('This access was revoked.');
    const [access_token, refresh_token] = ['twat_', 'twrt_'].map((prefix) => prefix + randomBytes(24).toString('hex'));
    state.oauth.set(access_token, { kind: 'access', appId, grantId, expires: now() + 3_600_000 });
    state.oauth.set(refresh_token, { kind: 'refresh', appId, grantId });
    return { access_token, refresh_token, token_type: 'Bearer', expires_in: 3600, scope: grant.scopes.join(' ') };
  };
  const strong = (password) => { if (String(password ?? '').length < 12) throw invalid('The password needs at least 12 characters.'); };

  const page = (data) => ({ data, next_cursor: null });
  const period = (query) => {
    const from = query.get('from'), to = query.get('to');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from ?? '') || !/^\d{4}-\d{2}-\d{2}$/.test(to ?? '') || from > to) throw invalid('The from and to dates are required, in YYYY-MM-DD format.');
    return [from, to];
  };

  const routes = [
    ['GET', '/api/v1/health', () => ({ status: 'ok', database: 'ok', queue: 'ok' }), 'public'],
    ['GET', '/api/v1/meta', () => ({ version: '0.1.0-test', min_extension_version: '0.1.0', public_instance: false, registration_open: true, github_sign_in: true }), 'public'],
    ['POST', '/api/v1/auth/login', ({ body }) => {
      if (state.logins.get(body.email) !== body.password || body.password === undefined) throw new HttpError(422, 'invalid_credentials', 'Wrong address or password.');
      return openSession();
    }, 'public'],
    // There is a single set of measurements here: a new account changes the name and the address, not the figures.
    ['POST', '/api/v1/auth/register', ({ body }) => {
      strong(body.password);
      if (!/^[a-z0-9_-]{3,30}$/i.test(body.username ?? '')) throw invalid('Usernames have 3 to 30 letters, digits or hyphens.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email ?? '')) throw invalid('This address isn’t valid.');
      if (state.logins.has(body.email)) throw new HttpError(409, 'email_taken', 'An account already exists with this address.');
      state.logins.set(body.email, body.password);
      account.user = { ...account.user, username: body.username, email: body.email, name: null, email_verified: false, created_at: new Date(now()).toISOString() };
      const proof = randomBytes(16).toString('hex');
      state.verifications.add(proof);
      console.log(`Link to confirm the address: ${siteUrl}/verify-email?token=${proof}`);
      return [201, openSession()];
    }, 'public'],
    // There is no GitHub here: the person comes straight back to the site, as if they had just accepted.
    ['GET', '/api/v1/auth/github/redirect', ({ response }) => {
      const code = randomBytes(16).toString('hex'), github = randomBytes(16).toString('hex');
      state.github.set(github, { code, expires: now() + 600_000 });
      return redirect(response, `${siteUrl}/api/session/github/callback?${new URLSearchParams({ code, state: github })}`);
    }, 'public'],
    ['GET', '/api/v1/auth/github/callback', ({ query }) => {
      const started = state.github.get(query.get('state'));
      state.github.delete(query.get('state'));
      if (!started || started.expires <= now() || started.code !== query.get('code')) throw invalid('This sign-in is unknown or has expired.');
      return openSession();
    }, 'public'],

    ['GET', '/api/v1/oauth/authorize', ({ query, response }) => redirect(response, account.requestAccess(query)), 'public'],
    ['POST', '/api/v1/oauth/token', ({ raw }) => {
      const form = new URLSearchParams(raw.toString()), app = appOf(form);
      if (form.get('grant_type') === 'refresh_token') {
        const old = state.oauth.get(form.get('refresh_token'));
        if (old?.kind !== 'refresh' || old.appId !== app.id || !grantOf(old)) throw invalid('This token is unknown or has been revoked.');
        forget(old.grantId);
        return giveTokens(app.id, old.grantId);
      }
      if (form.get('grant_type') !== 'authorization_code') throw invalid('This grant_type isn’t supported.');
      const code = account.codes.get(form.get('code'));
      account.codes.delete(form.get('code'));
      const proof = createHash('sha256').update(form.get('code_verifier') ?? '').digest('base64url');
      if (!code || code.expires <= now() || code.appId !== app.id || code.redirect_uri !== form.get('redirect_uri') || code.challenge !== proof) throw invalid('This code is unknown or has expired.');
      return giveTokens(app.id, code.grantId);
    }, 'public'],
    ['POST', '/api/v1/oauth/revoke', ({ raw }) => {
      const form = new URLSearchParams(raw.toString()), old = state.oauth.get(form.get('token'));
      // The same answer for an unknown token, as RFC 7009 asks.
      if (old && old.appId === appOf(form).id) { forget(old.grantId); account.grants = account.grants.filter((grant) => grant.id !== old.grantId); }
      return [200];
    }, 'public'],
    ['POST', '/api/v1/auth/password/forgot', ({ body }) => {
      // The same answer for an unknown address: we don't say who has an account.
      if (!state.logins.has(body.email)) return;
      const token = randomBytes(16).toString('hex');
      state.resets.set(token, body.email);
      console.log(`Link to change the password: ${siteUrl}/password?token=${token}`);
    }, 'public'],
    ['POST', '/api/v1/auth/password/reset', ({ body }) => {
      strong(body.password);
      if (!state.resets.has(body.token)) throw invalid('This link is unknown or has already been used.');
      state.logins.set(state.resets.get(body.token), body.password);
      state.resets.delete(body.token);
    }, 'public'],
    ['POST', '/api/v1/auth/email/verify', ({ body }) => { if (!state.verifications.delete(body.token)) throw invalid('This link is unknown or has already been used.'); account.user = { ...account.user, email_verified: true }; }, 'public'],
    ['POST', '/api/v1/auth/logout', ({ token }) => { state.sessions.delete(token); }],
    ['POST', '/api/v1/auth/device', ({ body }) => {
      if (!body.client_name) throw invalid('The client_name field is required.');
      const letters = 'BCDFGHJKLMNPQRSTVWXZ';
      const bytes = randomBytes(8);
      const user_code = [...bytes.subarray(0, 4)].map((byte) => letters[byte % 20]).join('') + '-' + [...bytes.subarray(4)].map((byte) => byte % 10).join('');
      const device_code = randomBytes(24).toString('hex');
      state.devices.set(device_code, { user_code, status: 'pending', name: `${body.client_name}, ${body.machine_name ?? hostname()}`, expires: now() + 600_000 });
      return [201, { device_code, user_code, verification_uri: `${siteUrl}/device`, expires_in: 600, interval: 1 }];
    }, 'public'],
    ['POST', '/api/v1/auth/device/approve', ({ body }) => {
      const device = [...state.devices.values()].find((candidate) => candidate.user_code === String(body.user_code ?? '').toUpperCase() && candidate.status === 'pending' && candidate.expires > now());
      if (!device) throw invalid('This code is unknown or has expired.');
      device.status = body.approve ? 'approved' : 'denied';
    }, 'session'],
    ['POST', '/api/v1/auth/device/token', ({ body }) => {
      const device = state.devices.get(body.device_code);
      if (!device) throw notFound();
      if (device.expires < now()) throw invalid('This code has expired.');
      if (device.status === 'denied') throw new HttpError(422, 'device_denied', 'The request was refused.');
      if (device.status === 'pending') throw new HttpError(428, 'authorization_pending', 'Waiting for approval.');
      state.devices.delete(body.device_code);
      const { key, secret: api_key } = account.addKey(device.name, core.EDITOR_SCOPES);
      return { api_key, key };
    }, 'public'],

    ['GET', '/api/v1/heartbeats', ({ query }) => { const [from, to] = period(query); return page(received(from, to, query.get('project_id') ?? undefined).sort((a, b) => a.time - b.time)); }],
    ['POST', '/api/v1/heartbeats', ({ body }) => {
      const result = acceptHeartbeat(body);
      if (result.status === 'rejected') throw invalid(result.error);
      return [202, result];
    }],
    ['GET', '/api/v1/languages', () => page(LANGUAGES.map((name) => ({ id: name.toLowerCase(), name }))), 'public'],
    ['POST', '/api/v1/heartbeats/batch', ({ body }) => {
      if (!Array.isArray(body.heartbeats) || body.heartbeats.length < 1 || body.heartbeats.length > 100) throw invalid('A batch holds 1 to 100 heartbeats.');
      const results = body.heartbeats.map(acceptHeartbeat);
      const count = (status) => results.filter((result) => result.status === status).length;
      return [202, { accepted: count('accepted'), duplicates: count('duplicate'), rejected: count('rejected'), results }];
    }],

    ['GET', '/api/v1/stats/today', () => {
      const day = today();
      return {
        date: day, totals: totals(day, day), average_human_seconds: empty ? Math.round(totals(core.addDays(day, -7), core.addDays(day, -1)).human_seconds / 7) : core.demoToday().average_human_seconds,
        current_project: currentProject(), projects: breakdown(day, day, 'project'), languages: breakdown(day, day, 'language'), hours: timeline(day, day, '15m').points,
        active_ai_sessions: sessionsBetween(day, day).filter((session) => session.status === 'active').length,
        goals: state.goals.map(progress), updated_at: new Date(now()).toISOString(),
      };
    }],
    ['GET', '/api/v1/stats/summary', ({ query }) => { const [from, to] = period(query); return summaryOf({ from, to }, query.get('project_id') ?? undefined, query.get('compare') === 'true'); }],
    ['GET', '/api/v1/stats/timeline', ({ query }) => {
      const interval = query.get('interval');
      if (!['15m', 'hour', 'day', 'week', 'month'].includes(interval)) throw invalid('The interval parameter is invalid.');
      return inUtc(timeline(...period(query), interval, query.get('project_id') ?? undefined));
    }],
    ['GET', '/api/v1/stats/breakdown', ({ query }) => {
      const by = query.get('by');
      if (!(by in keyOf)) throw invalid('The by parameter is invalid.');
      return { by, items: breakdown(...period(query), by, query.get('project_id') ?? undefined) };
    }],

    ['GET', '/api/v1/projects', ({ query }) => page(projects().filter((project) => (query.get('archived') === null || project.archived === (query.get('archived') === 'true')) && project.name.toLowerCase().includes((query.get('search') ?? '').toLowerCase())))],
    ['GET', '/api/v1/projects/:id', ({ id }) => projects().find((project) => project.id === id) ?? raise(notFound())],
    ['GET', '/api/v1/projects/:id/branches', ({ id }) => page(empty ? detail(id, 'branch') : toReal(core.demoBranches(id)))],
    ['GET', '/api/v1/projects/:id/files', ({ id }) => page(empty ? detail(id, 'entity') : core.demoFiles(id))],

    ['GET', '/api/v1/ai/summary', ({ query }) => {
      const [from, to] = period(query);
      const base = empty ? { sessions: 0, tokens: { input: 0, output: 0, cache_read: 0, cache_write: 0 }, attribution: { human_lines: 0, ai_lines: 0, unknown_lines: 0 } } : core.demoAiSummary(toDemo(from), toDemo(to));
      for (const beat of received(from, to)) {
        base.attribution.human_lines += beat.human_lines_changed ?? 0;
        base.attribution.ai_lines += beat.ai_lines_changed ?? 0;
        base.attribution.unknown_lines += beat.unknown_lines_changed ?? 0;
      }
      const sessions = sessionsBetween(from, to, true);
      const tokens = Object.fromEntries(Object.entries(base.tokens).map(([kind, count]) => [kind, sessions.reduce((sum, session) => sum + (session.tokens[kind] ?? 0), count)]));
      return { ...base, tokens, sessions: base.sessions + sessions.length, totals: totals(from, to) };
    }],
    ['GET', '/api/v1/ai/costs', ({ query }) => {
      const [from, to] = period(query);
      const by = query.get('by') ?? 'model';
      return empty ? costs(from, to, by) : toReal(core.demoAiCosts(toDemo(from), toDemo(to), by));
    }],
    ['GET', '/api/v1/ai/sessions', ({ query }) => page(query.get('from') ? sessionsBetween(...period(query)) : sessionsBetween('0000-01-01', '9999-12-31'))],
    ['PUT', '/api/v1/ai/sessions', ({ body }) => {
      if (!body.external_id || !body.tool || !body.started_at) throw invalid('external_id, tool and started_at are required.');
      const known = state.aiSessions.get(body.external_id);
      const session = {
        id: randomUUID(), model: null, project: null, branch: null, ended_at: null, cost_usd: 0, lines_changed: 0,
        tokens: { input: 0, output: 0, cache_read: 0, cache_write: 0 }, ...known, ...body, started_at: known && known.started_at < body.started_at ? known.started_at : body.started_at,
      };
      session.status = session.ended_at ? 'ended' : 'active';
      state.aiSessions.set(body.external_id, session);
      return shown(session);
    }],

    ['GET', '/api/v1/goals', () => page(state.goals)],
    ['POST', '/api/v1/goals', ({ body }) => {
      if (!String(body.title ?? '').trim() || !(body.target > 0) || !['human_time', 'agent_time', 'ai_cost'].includes(body.metric)
        || !['at_least', 'at_most'].includes(body.direction) || !['day', 'week', 'month'].includes(body.period)) throw invalid('The goal is incomplete.');
      const { title, metric, direction, target, period: span, project_ids = [], languages = [] } = body;
      const goal = { id: randomUUID(), title, metric, direction, target, period: span, project_ids, languages, active: true, created_at: new Date(now()).toISOString() };
      state.goals.push(goal);
      return [201, goal];
    }],
    ['DELETE', '/api/v1/goals/:id', ({ id }) => {
      if (!state.goals.some((goal) => goal.id === id)) throw notFound();
      state.goals = state.goals.filter((goal) => goal.id !== id);
    }],
    ['GET', '/api/v1/goals/:id/progress', ({ id }) => page([progress(state.goals.find((goal) => goal.id === id) ?? raise(notFound()))])],

    ['GET', '/api/v1/me/settings', () => state.settings],
    ['PATCH', '/api/v1/me/settings', ({ body }) => {
      const minutes = body.idle_timeout_minutes;
      if (minutes !== undefined && !(Number.isInteger(minutes) && minutes >= 1 && minutes <= 60)) throw invalid('The timeout goes from 1 to 60 minutes.');
      if (body.timezone !== undefined) try { new Intl.DateTimeFormat('en', { timeZone: body.timezone }); } catch { throw invalid('This time zone is unknown.'); }
      return Object.assign(state.settings, pick(body, Object.keys(state.settings)));
    }],
    ['GET', '/api/v1/me/privacy', () => state.privacy],
    ['PATCH', '/api/v1/me/privacy', ({ body }) => Object.assign(state.privacy, pick(body, Object.keys(state.privacy)))],

    ['GET', '/api/v1/teams/:id/dashboards/:dashboard/stats', ({ query }) => { const [from, to] = period(query); const stats = seed?.team ? teamStats(from, to) : empty ? { totals: totals(from, to), members: [], projects: breakdown(from, to, 'project'), timeline: timeline(from, to, 'day') } : toReal(core.demoTeamStats(toDemo(from), toDemo(to))); return { ...stats, timeline: inUtc(stats.timeline) }; }],
    ['GET', '/api/v1/teams/:id/ai/budget', ({ id }) => {
      const budget = account.budgetOf(id) ?? raise(notFound());
      const spent = seed?.team?.budget.spent_usd ?? (empty ? totals(periodStart('month'), today()).ai_cost_usd : core.demoBudget.spent_usd);
      return { ...budget, spent_usd: spent, ratio: spent / budget.monthly_limit_usd };
    }],
    ['GET', '/api/v1/teams/:id/consent', () => state.consent],
    ['PUT', '/api/v1/teams/:id/consent', ({ body }) => Object.assign(state.consent, pick(body, ['project_ids', 'share_human_time', 'share_agent_time', 'share_ai_cost']), { updated_at: new Date(now()).toISOString() })],

    ['POST', '/api/v1/assistant/conversations/:id/messages', async ({ id, body, response }) => {
      if (!account.conversations.has(id)) throw notFound();
      if (!String(body.content ?? '').trim()) throw invalid('The message is empty.');
      const items = breakdown(today(), today(), 'project');
      const send = (event, data) => response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
      const evidence = { tool: 'get_today', from: today(), to: today(), filters: { by: 'project' }, result: Object.fromEntries(items.map((item) => [item.label, core.formatDuration(item.human_seconds)])) };
      send('evidence', evidence);
      const answer = core.t('Today you coded {0}{1}. Answer from the test server, without an AI model.', core.formatDuration(totals(today(), today()).human_seconds), items[0] && core.t(', mostly on {0}', items[0].label));
      for (const text of answer.split(/(?<= )/)) { send('delta', { text }); await new Promise((resolve) => setTimeout(resolve, 15)); }
      account.remember(id, body.content, answer, [evidence]);
      send('done', { message_id: randomUUID() });
      response.end();
      return STREAMED;
    }],

    ...['metrics', 'logs'].map((signal) => ['POST', `/api/v1/otlp/v1/${signal}`, ({ body, raw, contentType }) => {
      state.otlp.push({ signal, body: contentType.includes('json') ? body : null, bytes: raw.length });
      // Claude Code sends what is new since its last export, for each session.
      for (const usage of signal === 'metrics' ? core.readClaudeUsage(body) : []) {
        const id = usage.session, end = Date.parse(usage.ended_at);
        const old = state.aiSessions.get(id) ?? { id: randomUUID(), external_id: id, tool: 'claude_code', model: null, project: null, branch: null, status: 'active', started_at: usage.started_at, ended_at: null, tokens: {}, cost_usd: 0, lines_changed: 0 };
        const work = claudeWork.get(id) ?? { parts: [], last: 0 };
        if (usage.agent_seconds) work.parts.push([end / 1000 - usage.agent_seconds, end / 1000]);
        claudeWork.set(id, { parts: work.parts, last: Math.max(work.last, end) });
        state.aiSessions.set(id, {
          ...old, model: usage.model ?? old.model, started_at: old.started_at < usage.started_at ? old.started_at : usage.started_at,
          cost_usd: old.cost_usd + usage.cost_usd, lines_changed: old.lines_changed + usage.lines_changed,
          tokens: Object.fromEntries(Object.entries(usage.tokens).map(([kind, count]) => [kind, count + (old.tokens[kind] ?? 0)])),
        });
      }
      // Codex doesn't name its sessions: each export that contains work becomes one.
      for (const { agent_seconds, ...usage } of signal === 'metrics' ? core.readCodexUsage(body) : []) {
        const id = randomUUID();
        state.aiSessions.set(id, { id, external_id: id, tool: 'codex', project: null, branch: null, status: 'ended', cost_usd: 0, lines_changed: 0, ...usage });
      }
      // Copilot repeats its totals in each export: only what is new since the last one counts.
      for (const totals of signal === 'metrics' ? core.readCopilotTotals(body) : []) {
        for (const { agent_seconds, ...usage } of core.copilotSince(totals, copilotTotals.get(totals.process))) {
          const id = randomUUID();
          state.aiSessions.set(id, { id, external_id: id, tool: 'copilot', project: null, branch: null, status: 'ended', cost_usd: 0, ...usage });
        }
        copilotTotals.set(totals.process, totals);
      }
      return {};
    }]),

    ...wakatimeRoutes({ accept: acceptHeartbeat, breakdown, totals, today, firstDay, zone: () => state.settings.timezone, projects, projectId, invalid, notFound }),
  ].map(([method, path, handler, access = 'any']) => ({
    method, handler, access, pattern: new RegExp(`^${path.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`),
  }));

  const accountKnows = (method, path) => account.routes.some(([known, pattern]) => known === method && new RegExp(`^${pattern.replace('.', '\\.').replace(/:\w+/g, '[^/]+?')}$`).test(path));

  async function handle(request, response) {
    const url = new URL(request.url, 'http://localhost');
    const candidates = routes.filter((route) => route.pattern.test(url.pathname));
    const route = candidates.find((candidate) => candidate.method === request.method);
    const path = url.pathname.replace(/^\/api\/v1/, '');
    if (!route && !accountKnows(request.method, path)) throw candidates.length ? new HttpError(405, 'method_not_allowed', 'Method not allowed.') : new HttpError(501, 'not_implemented', 'This route of the contract isn’t simulated.');
    const access = route?.access ?? (PUBLIC.test(path) ? 'public' : SESSION_ONLY.test(`${request.method} ${path}`) ? 'session' : 'any');

    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
      size += chunk.length;
      if (size > (path.startsWith('/imports/') ? MAX_IMPORT : MAX_BODY)) throw new HttpError(413, 'too_large', 'The request is too large.');
      chunks.push(chunk);
    }
    const raw = Buffer.concat(chunks);
    const contentType = request.headers['content-type'] ?? '';
    let body = {};
    if (raw.length && contentType.includes('json')) try { body = JSON.parse(raw.toString()) ?? {}; } catch { throw new HttpError(400, 'invalid_json', 'The JSON is invalid.'); }

    if (state.failure) {
      const { status, retryAfter } = state.failure;
      if (state.failure.times !== undefined && --state.failure.times <= 0) state.failure = null;
      throw new HttpError(status, 'simulated_failure', 'Simulated failure.', retryAfter ? { 'Retry-After': String(retryAfter) } : {});
    }

    const token = request.headers.authorization?.replace(/^Bearer /, '');
    const isSession = state.sessions.has(token);
    const app = state.oauth.get(token), grant = app?.kind === 'access' && app.expires > now() && grantOf(app);
    if (grant) grant.last_used_at = new Date(now()).toISOString();
    const ownKey = account.keyOf(request.headers['x-api-key'] ?? token), isKey = Boolean(grant || ownKey);
    if (access === 'wakatime' && !account.hasSecret(wakatimeSecret(request.headers.authorization) ?? '')) throw new HttpError(401, 'unauthenticated', 'Missing key or session.');
    if (access === 'session' && !isSession) throw new HttpError(isKey ? 403 : 401, isKey ? 'session_required' : 'unauthenticated', 'Sign in on the website.');
    if (access === 'any' && !isSession && !isKey) throw new HttpError(401, 'unauthenticated', 'Missing key or session.');

    if (access === 'any' && !isSession) {
      const needed = SCOPES.find(({ method, pattern }) => method === request.method && pattern.test(url.pathname))?.scope;
      if (needed && !(grant || ownKey).scopes.includes(needed)) throw new HttpError(403, 'missing_scope', core.t('This key doesn’t have the permission {0}.', needed));
    }

    state.requests.push({ method: request.method, path: url.pathname, body });
    if (!route) {
      const { status, value, raw: file } = account.handle(request.method, path, { query: url.searchParams, body, raw });
      const content = await file?.body;
      response.writeHead(status, { 'Content-Type': file?.type ?? 'application/json', ...(file?.name && { 'Content-Disposition': `attachment; filename="${file.name}"` }) });
      response.end(file ? content : value === undefined ? undefined : JSON.stringify(value, inLanguage));
      return;
    }
    const result = await route.handler({ ...route.pattern.exec(url.pathname).groups, query: url.searchParams, body, raw, contentType, token, response, headers: request.headers });
    if (result === STREAMED) return;
    const [status, value] = Array.isArray(result) ? result : [result === undefined ? 204 : 200, result];
    response.writeHead(status, { 'Content-Type': 'application/json' });
    response.end(value === undefined ? undefined : JSON.stringify(value, inLanguage));
  }

  const server = createServer((request, response) => {
    spoken.run(core.pickLocale(request.headers['accept-language']), () => handle(request, response).catch((error) => {
      if (response.headersSent) { response.end(); return; }
      const known = error instanceof HttpError || error instanceof core.ApiError;
      if (!known) console.error(error);
      const status = known ? error.status : 500;
      const detail = core.t(known ? error.message : 'Test server error.');
      response.writeHead(status, { 'Content-Type': 'application/problem+json', ...error.headers });
      response.end(JSON.stringify({ type: 'about:blank', title: detail, status, detail, code: known ? error.code : 'internal', request_id: randomUUID() }));
    }));
  });

  return {
    state, server, account,
    listen: (port = 0, host = '127.0.0.1') => new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, host, () => resolve(`http://127.0.0.1:${server.address().port}`));
    }),
    close: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }),
  };
}

const LANGUAGES = ['C', 'C#', 'C++', 'CSS', 'Dart', 'Go', 'HTML', 'Java', 'JavaScript', 'JSON', 'Kotlin', 'Lua', 'Markdown', 'PHP', 'Python', 'Ruby', 'Rust', 'SQL', 'Swift', 'TypeScript', 'YAML'];
const TOOL_NAMES = { claude_code: 'Claude Code', codex: 'Codex', cursor: 'Cursor', copilot: 'Copilot' };
/** The examples are kept in English, then translated when sent. A text written by the person isn't in the list: it doesn't change. */
const inLanguage = (key, value) => (typeof value === 'string' && ['title', 'name', 'description', 'client_name', 'client_details'].includes(key) ? core.t(value) : value);
const STREAMED = Symbol('streamed');
const redirect = (response, location) => { response.writeHead(302, { Location: location }); response.end(); return STREAMED; };
const PUBLIC = /^\/(public\/|reports\/unsubscribe$)/;
/** Routes kept for the website: an API key isn't enough, as in the contract. */
const SESSION_ONLY = /^(\w+ \/(api-keys|assistant|oauth)|DELETE \/(me|heartbeats)$|GET \/integrations$|POST \/(integrations\/|teams\/join))/;
const raise = (error) => { throw error; };
const pick = (source, keys) => Object.fromEntries(keys.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]));

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // The French names came first: they still work.
  const empty = process.argv.includes('--empty') || process.argv.includes('--vide');
  const at = process.argv.indexOf('--data');
  const data = at > 0 ? process.argv[at + 1] : null;
  if (at > 0 && !existsSync(data ?? '')) fail(`${process.argv[at]} needs an existing folder.`);
  const port = Number(process.env.PORT ?? 8000);
  const url = await createMockApi({ data, empty: empty || data !== null, siteUrl: process.env.TICKWISE_SITE_URL }).listen(port, process.env.HOST)
    .catch((error) => fail(error.code === 'EADDRINUSE' ? `Port ${port} is already in use. Choose another one with PORT.` : error.message));
  await hello('Test server. It keeps everything in memory.');
  const paint = painter();
  console.log([
    paint.section('Ready'), paint.row('Address', paint.link(url)), paint.row('Account', `${ACCOUNT.email} / ${ACCOUNT.password}`), paint.row('API key', DEFAULT_KEY), paint.row('WakaTime', `${url}${WAKATIME_PATH} (key ${WAKATIME_KEY})`),
    paint.row('Data', data ? `folder ${data}` : empty ? 'none' : 'built-in sample'),
    paint.row('Website', process.platform === 'win32' ? `$env:TICKWISE_API_URL='${url}'; pnpm dev` : `TICKWISE_API_URL=${url} pnpm dev`), '',
  ].join('\n'));
}
