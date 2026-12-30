import { addFrench, type AiSession, formatClock, formatCompact, formatDay, formatDuration, formatHour, formatPercent, formatUsd, localDay, readLocaleFrom, speakDuration, t, type TimelinePoint, words } from '@tickwise/core';
import { FRENCH } from '../french.ts';
import { WIDGETS, type Days, type Layout, type Snapshot, type Status, type ToHost, type ViewState, type WidgetId } from '../view.ts';
import { BOX, hand, pegs, RING, TICKS } from './crown.ts';

declare function acquireVsCodeApi(): { postMessage(message: ToHost): void };
addFrench(FRENCH);
readLocaleFrom(() => (document.documentElement.lang === 'fr' ? 'fr' : 'en'));
const host = acquireVsCodeApi();
const app = document.getElementById('app')!;
const live = document.getElementById('live')!;
const full = document.body.classList.contains('full');

const NAMES: Record<WidgetId, string> = words({ today: 'Today', project: 'Current project', agents: 'AI agents', goals: 'Goals', rhythm: 'Rhythm', languages: 'Languages and files' });
const TOOLS: Record<AiSession['tool'], string> = words({ claude_code: 'Claude Code', codex: 'Codex', cursor: 'Cursor', copilot: 'Copilot', other: 'Other agent' });
let state: ViewState | null = null;
let arrived = false;
let dragged: WidgetId | null = null;
let chosen: { days: Days; project: string | null } = { days: 7, project: null };

type Child = Node | string | null | undefined | false;
type Props = Record<string, string | number | boolean | ((event: never) => void) | undefined>;
/** Creates an element. Text always goes through text nodes, never through HTML. */
function h(tag: string, props: Props = {}, ...children: Child[]): HTMLElement {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (typeof value === 'function') node.addEventListener(name, value as unknown as EventListener);
    else if (typeof value === 'boolean') node.toggleAttribute(name, value);
    else if (value !== undefined) node.setAttribute(name, String(value));
  }
  node.append(...children.filter((child): child is Node | string => child !== null && child !== undefined && child !== false));
  return node;
}
const size = (node: HTMLElement, name: string, ratio: number) => { node.style.setProperty(name, `${Math.max(0, Math.min(1, ratio || 0)) * 100}%`); return node; };
const send = (command: Extract<ToHost, { type: 'command' }>['command']) => () => host.postMessage({ type: 'command', command });
const bar = (ratio: number, tone: 'human' | 'agent') => size(h('span', { class: `bar ${tone}`, 'aria-hidden': 'true' }), '--size', ratio);
const row = (label: string, value: string, ratio?: number, tone: 'human' | 'agent' = 'human') => h('li', { class: 'row' }, h('span', { class: 'name', title: label }, label), h('span', { class: 'value' }, value), ratio !== undefined && bar(ratio, tone));
const quiet = (...children: Child[]) => h('p', { class: 'quiet' }, ...children);

/* Widgets */

/** Like `h`, for drawings. */
function g(tag: string, props: Record<string, string | number | undefined> = {}, ...children: Child[]): SVGElement {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(props)) if (value !== undefined) node.setAttribute(name, String(value));
  node.append(...children.filter((child): child is Node | string => Boolean(child)));
  return node;
}
const localHour = (time: string | number, timeZone: string) => {
  const [hour, minute] = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(time)).split(':').map(Number);
  return hour! + minute! / 60;
};

/** The day as a crown, with your time in the center. */
function crown(day: Snapshot['today'], timezone: string, total: number, now: number): SVGElement {
  const bars = day.hours.map((point) => ({ ...point, hour: localHour(point.start, timezone) }));
  const spoken = t('{0} of coding today, {1} of agents', speakDuration(total), speakDuration(day.totals.agent_seconds));
  const [cx, cy] = RING.center;
  // The hand never sits before an activity already counted, even if the computer's clock is late.
  const latest = Math.max(now, ...day.hours.filter((point) => point.human_seconds || point.agent_seconds).map((point) => Date.parse(point.end)));
  return g('svg', { class: 'crown', viewBox: `0 0 ${BOX.width} ${BOX.height}`, role: 'img', 'aria-label': spoken },
    g('path', { class: 'shadow', d: RING.face, 'fill-rule': 'evenodd', transform: `translate(0 ${RING.drop})` }),
    g('path', { class: 'edge deep', d: RING.inside }), g('path', { class: 'edge', d: RING.front }), g('path', { class: 'face', d: RING.face, 'fill-rule': 'evenodd' }),
    ...TICKS.map((line) => g('line', { class: 'tick', ...line })),
    g('line', { class: 'hand', ...hand(localHour(latest, timezone)) }),
    g('text', { class: 'total', x: cx, y: cy }, formatDuration(total)), g('text', { class: 'unit', x: cx, y: cy + 15 }, t('of coding')),
    ...pegs(bars).map(({ who, hour, ...line }) => { const peg = g('line', { class: `peg ${who}`, ...line }); peg.style.setProperty('--i', String(Math.round((hour % 24) * 4) % 96)); return peg; }));
}

function today({ today: day, timezone }: Snapshot, extra: number): Child[] {
  const total = day.totals.human_seconds + extra, gap = total - day.average_human_seconds;
  return [
    crown(day, timezone, total, state?.now ?? Date.now()), legend(),
    quiet(day.average_human_seconds > 0 ? t('{0} {1} than your average', formatDuration(Math.abs(gap)), gap >= 0 ? t('more') : t('less')) : t('Your average appears after a few days.')),
  ];
}

function project({ today: day, branches }: Snapshot): Child[] {
  const current = day.current_project;
  if (!current) return [quiet(t('Open a file: its project will show here.'))];
  const list = (branches?.items ?? []).filter((item) => item.human_seconds >= 60).slice(0, 4);
  return [
    h('p', { class: 'strong' }, current.name), current.branch && h('p', { class: 'branch' }, current.branch),
    h('dl', { class: 'pair' }, h('div', {}, h('dt', {}, t('Today')), h('dd', {}, formatDuration(current.today_seconds))), h('div', {}, h('dt', {}, t('This week')), h('dd', {}, formatDuration(current.week_seconds)))),
    // A single branch: its time is already the project's.
    list.length > 1 && h('div', { class: 'half' }, h('h3', {}, t('Today’s branches')), h('ul', { class: 'rows' }, ...list.map((item) => row(item.label, formatDuration(item.human_seconds), item.human_seconds / list[0]!.human_seconds)))),
    h('button', { class: 'secondary', click: send('project') }, t('View project')),
  ];
}

function agents({ today: day, ai, sessions, timezone }: Snapshot): Child[] {
  if (!sessions.length && !day.totals.agent_seconds) return [quiet(t('No agents today.')), h('button', { class: 'secondary', click: send('linkAgent') }, t('Link an agent'))];
  const tokens = Object.values(ai.tokens).reduce((sum, count) => sum + count, 0);
  const active = sessions.filter((session) => session.status === 'active');
  return [
    h('dl', { class: 'pair' }, h('div', {}, h('dt', {}, t('Estimated cost')), h('dd', {}, formatUsd(day.totals.ai_cost_usd))), h('div', {}, h('dt', {}, t('Agent time')), h('dd', {}, formatDuration(day.totals.agent_seconds)))),
    active.length
      ? h('ul', { class: 'rows' }, ...active.map((session) => h('li', { class: 'row' }, h('span', { class: 'name' }, h('span', { class: 'dot', 'aria-hidden': 'true' }), `${TOOLS[session.tool]}${session.project ? `, ${session.project}` : ''}`), h('span', { class: 'value' }, t('since {0}', formatClock(session.started_at, timezone))))))
      : null,
    quiet(t('{0}{1} tokens. The cost is not a bill.', active.length ? '' : t('No session running. '), formatCompact(tokens))),
  ];
}

function goals({ today: day, goals: list }: Snapshot): Child[] {
  if (!list.length) return [quiet(t('Aim for coding time, or a cost you don’t want to exceed.')), h('button', { class: 'secondary', click: send('goal') }, t('Create a goal'))];
  return [h('ul', { class: 'rows' }, ...list.slice(0, 5).map((goal) => {
    const progress = day.goals.find((item) => item.goal_id === goal.id);
    if (!progress) return row(goal.title, '');
    const show = goal.metric === 'ai_cost' ? formatUsd : formatDuration;
    const gap = progress.target - progress.value, limit = goal.direction === 'at_most';
    const text = gap > 0 ? t(limit ? '{0} left' : '{0} to go', show(gap)) : limit && gap < 0 ? t('over by {0}', show(-gap)) : t('reached');
    const item = row(goal.title, text, progress.ratio, goal.metric === 'human_time' ? 'human' : 'agent');
    if (limit && gap < 0) item.classList.add('over');
    return item;
  }))];
}

function columns(points: TimelinePoint[], label: (point: TimelinePoint) => string, caption: string, ends: [string, string]): HTMLElement {
  const top = Math.max(1, ...points.map((point) => Math.max(point.human_seconds, point.agent_seconds)));
  const chart = h('div', { class: 'chart', role: 'img', 'aria-label': caption });
  const note = h('p', { class: 'quiet note' }, caption);
  for (const point of points) {
    const text = t('{0}: you {1}, agents {2}', label(point), formatDuration(point.human_seconds), formatDuration(point.agent_seconds));
    chart.append(h('span', { class: 'column', title: text, pointerenter: () => { note.textContent = text; } },
      size(h('span', { class: `human${point.human_seconds ? '' : ' none'}` }), '--size', point.human_seconds / top), size(h('span', { class: `agent${point.agent_seconds ? '' : ' none'}` }), '--size', point.agent_seconds / top)));
  }
  chart.addEventListener('pointerleave', () => { note.textContent = caption; });
  return h('div', {}, chart, h('p', { class: 'axis', 'aria-hidden': 'true' }, ...ends.map((end) => h('span', {}, end))), note);
}
const legend = () => h('p', { class: 'legend' }, h('span', { class: 'key human' }), t('You'), h('span', { class: 'key agent' }), t('Agents'));

function rhythm({ today: day, timezone }: Snapshot): Child[] {
  // Quarter hours are grouped by hour, easier to read in a narrow panel.
  const hours = new Map<number, TimelinePoint>();
  for (const point of day.hours) {
    const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour: '2-digit', hourCycle: 'h23' }).format(new Date(point.start)));
    const sum = hours.get(hour) ?? { ...point, human_seconds: 0, agent_seconds: 0 };
    sum.human_seconds += point.human_seconds; sum.agent_seconds += point.agent_seconds;
    hours.set(hour, sum);
  }
  const busy = [...hours].filter(([, point]) => point.human_seconds || point.agent_seconds).map(([hour]) => hour);
  if (!busy.length) return [quiet(t('Your activity by hour will show here.'))];
  const from = Math.max(0, Math.min(...busy, 8)), to = Math.min(23, Math.max(...busy, from + 9));
  const points = Array.from({ length: to - from + 1 }, (_, index) => hours.get(from + index) ?? { start: '', end: '', human_seconds: 0, agent_seconds: 0 });
  const best = busy.reduce((a, b) => (hours.get(b)!.human_seconds > hours.get(a)!.human_seconds ? b : a));
  return [columns(points, (point) => formatHour(from + points.indexOf(point)), t('Your busiest hour: {0}', formatHour(best)), [formatHour(from), formatHour(to + 1)])];
}

function languages({ today: day, files }: Snapshot): Child[] {
  if (!day.languages.length) return [quiet(t('Nothing to show yet.'))];
  const top = day.languages[0]!.human_seconds || 1;
  return [
    h('div', { class: 'half' }, h('ul', { class: 'rows' }, ...day.languages.slice(0, 4).map((item) => row(item.label, formatDuration(item.human_seconds), item.human_seconds / top)))),
    files.items.length > 0 && h('div', { class: 'half' }, h('h3', {}, t('Files')), h('ul', { class: 'rows' }, ...files.items.slice(0, 4).map((item) => row(item.label, formatDuration(item.human_seconds))))),
  ];
}

/* Rangement */

function save(layout: Layout, message: string): void {
  if (!state) return;
  state = { ...state, layout };
  live.textContent = message;
  host.postMessage({ type: 'layout', layout });
  render();
}
const without = (list: WidgetId[], id: WidgetId) => list.filter((item) => item !== id);

function move(id: WidgetId, step: number): void {
  if (!state) return;
  const { layout } = state, shown = layout.order.filter((item) => !layout.hidden.includes(item));
  const target = shown[shown.indexOf(id) + step];
  if (target) place(id, target);
}
function place(id: WidgetId, target: WidgetId): void {
  if (!state || id === target) return;
  const { layout } = state, down = layout.order.indexOf(id) < layout.order.indexOf(target);
  const order = without(layout.order, id);
  order.splice(order.indexOf(target) + (down ? 1 : 0), 0, id);
  const shown = order.filter((item) => !layout.hidden.includes(item));
  save({ ...layout, order }, t('{0}, position {1} of {2}', NAMES[id], shown.indexOf(id) + 1, shown.length));
  document.querySelector<HTMLElement>(`#w-${id} .grip`)?.focus();
}

function widget(id: WidgetId, snapshot: Snapshot, extra: number, layout: Layout): HTMLElement {
  const content = { today: () => today(snapshot, extra), project: () => project(snapshot), agents: () => agents(snapshot), goals: () => goals(snapshot), rhythm: () => rhythm(snapshot), languages: () => languages(snapshot) }[id];
  const closed = layout.collapsed.includes(id);
  const keys = (event: KeyboardEvent) => {
    const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key];
    if (step) { event.preventDefault(); move(id, step); }
  };
  const box = h('section', {
    id: `w-${id}`, class: 'widget', 'aria-labelledby': `t-${id}`,
    dragover: (event: DragEvent) => { if (dragged && dragged !== id) { event.preventDefault(); box.classList.add('target'); } },
    dragleave: () => box.classList.remove('target'),
    drop: (event: DragEvent) => { event.preventDefault(); if (dragged) place(dragged, id); },
  },
  h('header', {},
    h('button', {
      class: 'grip icon', draggable: 'true', title: t('Move: drag, or use the arrow keys'), 'aria-label': t('Move {0} with the arrow keys', NAMES[id]), keydown: keys,
      dragstart: (event: DragEvent) => { dragged = id; event.dataTransfer?.setData('text/plain', id); event.dataTransfer?.setDragImage(box, 12, 12); requestAnimationFrame(() => box.classList.add('dragged')); },
      dragend: () => { dragged = null; box.classList.remove('dragged'); if (state) render(); },
    }, h('span', { class: 'i-grip', 'aria-hidden': 'true' })),
    h('h2', { id: `t-${id}` }, NAMES[id]),
    h('button', { class: 'icon', 'aria-expanded': String(!closed), 'aria-label': `${closed ? t('Expand') : t('Collapse')} ${NAMES[id]}`, title: closed ? t('Expand') : t('Collapse'), click: () => save({ ...layout, collapsed: closed ? without(layout.collapsed, id) : [...layout.collapsed, id] }, `${NAMES[id]} ${closed ? t('expanded') : t('collapsed')}`) }, h('span', { class: closed ? 'i-plus' : 'i-minus', 'aria-hidden': 'true' })),
    h('button', { class: 'icon', 'aria-label': t('Hide {0}', NAMES[id]), title: t('Hide'), click: () => { save({ ...layout, hidden: [...layout.hidden, id] }, t('{0} hidden', NAMES[id])); document.querySelector<HTMLElement>('.hidden-list button')?.focus(); } }, h('span', { class: 'i-close', 'aria-hidden': 'true' }))),
  closed ? null : h('div', { class: 'content' }, ...content()));
  return box;
}

/* States and page */

const BANNERS: Partial<Record<Status, { text: string; action?: [string, Extract<ToHost, { type: 'command' }>['command']] }>> = words({
  offline: { text: 'Offline. Your activity is kept on this computer.', action: ['Try again', 'refresh'] },
  error: { text: 'The server returned an error. Your activity is kept on this computer.', action: ['Try again', 'refresh'] },
  auth: { text: 'Your key was refused. Sign in again to resume uploads.', action: ['Sign in again', 'connect'] },
  paused: { text: 'Paused. Nothing is being measured.', action: ['Resume', 'resume'] },
});

function welcome(): HTMLElement {
  return h('div', { class: 'welcome' },
    h('div', { class: 'mark', 'aria-hidden': 'true' }, ...['', '', 'tall', '', 'agent'].map((name) => h('span', { class: name }))),
    h('h1', {}, t('Your code and your agents, on the same scale')), h('p', {}, t('Connect {0} to your Tickwise server. Your time shows up here in under a minute.', document.body.dataset.editor ?? 'VS Code')),
    h('button', { class: 'primary', click: send('connect') }, t('Sign in')), quiet(t('Your code, prompts and keystrokes never leave this computer.')));
}

function report(): HTMLElement {
  const ask = () => { host.postMessage({ type: 'report', ...chosen }); render(); };
  const data = state?.report, fresh = data && data.days === chosen.days && data.project === chosen.project ? data : null;
  const choices = data?.projects.items ?? state?.snapshot?.today.projects ?? [];
  const select = h('select', { 'aria-label': t('Project'), change: (event: Event) => { chosen = { ...chosen, project: (event.target as HTMLSelectElement).value || null }; ask(); } },
    h('option', { value: '' }, t('All projects')), ...choices.map((item) => h('option', { value: item.key, selected: item.key === chosen.project }, item.label)));
  const top = Math.max(1, ...(fresh?.projects.items.map((item) => item.human_seconds) ?? []));
  return h('section', { class: 'report', 'aria-labelledby': 'report-title' },
    h('header', {}, h('h2', { id: 'report-title' }, t('Your last {0} days', chosen.days)), h('div', { class: 'filters' }, select,
      h('div', { class: 'switch', role: 'group', 'aria-label': t('Period') }, ...([7, 30] as const).map((days) => h('button', { 'aria-pressed': String(chosen.days === days), click: () => { chosen = { ...chosen, days }; ask(); } }, t('{0} days', days)))))),
    fresh ? h('div', { class: 'report-body' },
      h('dl', { class: 'figures' }, ...([[t('Your time'), formatDuration(fresh.summary.totals.human_seconds)], [t('Agent time'), formatDuration(fresh.summary.totals.agent_seconds)], [t('Estimated AI cost'), formatUsd(fresh.summary.totals.ai_cost_usd)], [t('Per active day'), formatDuration(fresh.summary.daily_average_seconds)]] as const).map(([name, value]) => h('div', {}, h('dt', {}, name), h('dd', {}, value)))),
      legend(), columns(fresh.timeline.points, (point) => formatDay(localDay(point.start, state?.snapshot?.timezone ?? 'UTC')), fresh.summary.best_day ? t('Your longest day: {0}', formatDay(fresh.summary.best_day)) : t('No activity in this period'), [fresh.summary.from, fresh.summary.to].map((day) => formatDay(day, { day: 'numeric', month: 'short' })) as [string, string]),
      h('div', { class: 'split' },
        h('div', {}, h('h3', {}, t('Projects')), h('ul', { class: 'rows' }, ...fresh.projects.items.slice(0, 6).map((item) => row(item.label, formatDuration(item.human_seconds), item.human_seconds / top)))),
        h('div', {}, h('h3', {}, t('Languages')), h('ul', { class: 'rows' }, ...fresh.languages.items.slice(0, 6).map((item) => row(item.label, `${formatDuration(item.human_seconds)}, ${formatPercent(item.share)}`, item.share))))))
      : quiet(state?.status === 'offline' ? t('Your history comes back once you’re online.') : t('Loading…')));
}

function render(): void {
  if (!state || dragged) return;
  const { status, snapshot, layout, extraSeconds, message, pending } = state;
  if (status === 'setup') { app.replaceChildren(welcome()); return; }
  const focused = document.activeElement?.closest('section')?.id;
  const label = document.activeElement?.getAttribute('aria-label');
  const banner = BANNERS[status];
  const shown = layout.order.filter((id) => !layout.hidden.includes(id));
  app.replaceChildren(...[
    full && h('div', { class: 'title' }, h('h1', {}, snapshot ? formatDay(snapshot.today.date) : 'Tickwise'), h('button', { class: 'primary', click: send('site') }, t('Open the website'))),
    banner && h('div', { class: `banner ${status}`, role: status === 'auth' ? 'alert' : 'status' }, h('p', {}, banner.text, message && status !== 'paused' ? h('span', { class: 'quiet' }, ` ${message}`) : null, pending && status !== 'paused' ? h('span', { class: 'quiet' }, t(' {0} upload{1} waiting.', pending, pending > 1 ? 's' : '')) : null), banner.action && h('button', { class: 'secondary', click: send(banner.action[1]) }, banner.action[0])),
    snapshot ? h('div', { class: 'widgets' }, ...shown.map((id) => widget(id, snapshot, extraSeconds, layout)))
      : h('p', { class: 'quiet waiting' }, status === 'offline' || status === 'error' ? t('Your numbers come back once you’re online.') : status === 'loading' ? t('Reading your numbers for the first time…') : t('No numbers for today.')),
    snapshot && layout.hidden.length > 0 && h('div', { class: 'hidden-list' }, quiet(t('Hidden')), ...WIDGETS.filter((id) => layout.hidden.includes(id)).map((id) => h('button', { class: 'chip', 'aria-label': t('Show {0}', NAMES[id]), click: () => save({ ...layout, hidden: without(layout.hidden, id) }, t('{0} shown', NAMES[id])) }, h('span', { class: 'i-plus', 'aria-hidden': 'true' }), NAMES[id]))),
    full && snapshot && report(),
  ].filter((node): node is HTMLElement => Boolean(node)));
  if (snapshot && !arrived) { arrived = true; document.body.classList.add('enter'); setTimeout(() => document.body.classList.remove('enter'), 2200); }
  // An update must not make the keyboard lose its place.
  if (label) [...document.querySelectorAll<HTMLElement>(focused ? `#${focused} [aria-label]` : '[aria-label]')].find((node) => node.getAttribute('aria-label') === label)?.focus();
}

let asked = false;
window.addEventListener('message', (event: MessageEvent<ViewState>) => {
  if (!event.data || typeof event.data.status !== 'string') return;
  state = event.data;
  render();
  if (full && state.snapshot && !asked) { asked = true; host.postMessage({ type: 'report', ...chosen }); }
});
host.postMessage({ type: 'ready' });
