/** The routes the tools of WakaTime call, under /api/wakatime/v1, for the test server. */
import { createHash } from 'node:crypto';
import * as core from '../packages/core/src/index.ts';

/** Their tools refuse `tw_test_demo`: this one has the shape they want. */
export const WAKATIME_KEY = '7e57de30-0000-4000-8000-000000000000';
export const WAKATIME_PATH = '/api/wakatime/v1';

/** They send no identifier. It comes from the content, so the same heartbeat, sent or imported again, counts once. */
export function wakatimeId({ time, entity, type }) {
  const hash = createHash('sha256').update(`${time}|${entity}|${type}`).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-5${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

/** "Basic" followed by the key alone, or by the key as a user name. */
export function wakatimeSecret(header) {
  const encoded = /^Basic (\S+)$/i.exec(header ?? '')?.[1];
  return encoded ? Buffer.from(encoded, 'base64').toString().replace(/:$/, '') : null;
}

const RANGES = { last_7_days: 7, last_30_days: 30, last_6_months: 182, last_year: 365, all_time: null };
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function wakatimeRoutes({ accept, breakdown, totals, today, firstDay, zone, projects, projectId, invalid, notFound }) {
  const receive = (raw, headers) => {
    let machine = null;
    try { machine = decodeURIComponent(headers['x-machine-name'] ?? '') || null; } catch { /* Not worth losing the time for. */ }
    const beat = core.readWakatimeHeartbeat(raw, machine);
    if (!beat) return [{ error: 'The heartbeat needs an entity and a time.' }, 400];
    const { id, status, error } = accept({ id: wakatimeId(beat), ...beat });
    return status === 'rejected' ? [{ error }, 400] : [{ data: { id, entity: beat.entity, type: beat.type, time: beat.time } }, 201];
  };
  const parts = (from, to, by, project) => breakdown(from, to, by, project).filter((item) => item.human_seconds > 0).map((item) => {
    const time = core.wakatimeTime(item.human_seconds);
    return { name: item.label, ...time, seconds: time.total_seconds % 60, percent: Math.round(item.share * 10_000) / 100 };
  });
  /** Only your own time: an agent's is another clock, and their tools have a single one. */
  const activity = (from, to, project) => ({
    categories: parts(from, to, 'category', project), projects: parts(from, to, 'project', project), languages: parts(from, to, 'language', project), editors: parts(from, to, 'editor', project),
    machines: parts(from, to, 'machine', project), operating_systems: [], dependencies: [],
  });
  const range = (from, to = from) => ({ start: `${from}T00:00:00Z`, end: `${to}T23:59:59Z`, timezone: zone() });
  const day = (date, project) => ({ grand_total: core.wakatimeTime(totals(date, date, project).human_seconds), ...activity(date, date, project), range: { date, text: date, ...range(date) } });
  const bar = () => { const data = day(today()); return { data: { ...data, range: { ...data.range, text: 'Today' } } }; };

  return [
    ['POST', '/users/current/heartbeats', ({ body, headers }) => {
      const [answer, status] = receive(body, headers);
      if (status !== 201) throw invalid(answer.error);
      return [202, answer];
    }],
    ['POST', '/users/current/heartbeats.bulk', ({ body, headers }) => {
      if (!Array.isArray(body)) throw invalid('Send a list of heartbeats.');
      return [202, { responses: body.map((beat) => receive(beat, headers)) }];
    }],
    // wakatime-cli asks for the first one, the documentation of WakaTime names the second.
    ['GET', '/users/current/statusbar/today', bar],
    ['GET', '/users/current/status_bar/today', bar],
    ['GET', '/users/current/summaries', ({ query }) => {
      const start = query.get('start') ?? '', end = query.get('end') ?? '', name = query.get('project');
      if (!DATE.test(start) || !DATE.test(end) || end < start || core.addDays(start, 366) < end) throw invalid('Give a start and an end, at most a year apart.');
      const data = [];
      for (let date = start; date <= end; date = core.addDays(date, 1)) data.push(day(date, name ? projectId(name) : undefined));
      return { data, start: range(start).start, end: range(end).end, cumulative_total: core.wakatimeTime(data.reduce((sum, item) => sum + item.grand_total.total_seconds, 0)) };
    }],
    ['GET', '/users/current/stats/:range', ({ range: name }) => {
      if (!Object.hasOwn(RANGES, name)) throw notFound();
      const to = today(), from = RANGES[name] ? core.addDays(to, 1 - RANGES[name]) : firstDay(), total = core.wakatimeTime(totals(from, to).human_seconds);
      const days = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1, average = core.wakatimeTime(total.total_seconds / days);
      return { data: { range: name, ...range(from, to), status: 'ok', is_up_to_date: true, percent_calculated: 100, total_seconds: total.total_seconds, human_readable_total: total.text, daily_average: average.total_seconds, human_readable_daily_average: average.text, ...activity(from, to) } };
    }],
    ['GET', '/users/current/projects', () => ({ data: projects().map((project) => ({ id: project.id, name: project.name, repository: null, created_at: project.first_seen_at, last_heartbeat_at: project.last_seen_at })) })],
    ['GET', '/users/current/all_time_since_today', () => {
      const from = firstDay(), to = today();
      return { data: { ...core.wakatimeTime(totals(from, to).human_seconds), is_up_to_date: true, percent_calculated: 100, range: { start_date: from, end_date: to, ...range(from, to) } } };
    }],
  ].map(([method, path, handler]) => [method, `${WAKATIME_PATH}${path.replace('.', '\\.')}`, handler, 'wakatime']);
}
