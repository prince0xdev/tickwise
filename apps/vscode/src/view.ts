import type { AiSession, AiSummary, Breakdown, Goal, Summary, Timeline, Today } from '@tickwise/core';

export const WIDGETS = ['today', 'project', 'agents', 'goals', 'rhythm', 'languages'] as const;
export type WidgetId = (typeof WIDGETS)[number];
export interface Layout { order: WidgetId[]; hidden: WidgetId[]; collapsed: WidgetId[] }

/** Repairs an old or damaged layout: every widget is there once, unknown ones go. */
export function cleanLayout(value: unknown): Layout {
  const layout = (value && typeof value === 'object' ? value : {}) as Partial<Record<keyof Layout, unknown>>;
  const list = (items: unknown) => [...new Set(Array.isArray(items) ? items : [])].filter((id): id is WidgetId => WIDGETS.includes(id as WidgetId));
  const order = list(layout.order);
  return { order: [...order, ...WIDGETS.filter((id) => !order.includes(id))], hidden: list(layout.hidden), collapsed: list(layout.collapsed) };
}

export type Status = 'setup' | 'loading' | 'ok' | 'offline' | 'error' | 'auth' | 'paused';
export interface Snapshot { today: Today; goals: Goal[]; ai: AiSummary; sessions: AiSession[]; files: Breakdown; branches?: Breakdown; timezone: string; at: number }
export type Days = 7 | 30;
export interface Report { days: Days; project: string | null; summary: Summary; timeline: Timeline; projects: Breakdown; languages: Breakdown }

export interface ViewState {
  status: Status; message: string; pending: number;
  /** Seconds measured here but not sent yet. */
  extraSeconds: number;
  layout: Layout; snapshot: Snapshot | null; report: Report | null; now: number;
}

export type ToHost =
  | { type: 'ready' }
  | { type: 'layout'; layout: Layout }
  | { type: 'report'; days: Days; project: string | null }
  | { type: 'command'; command: 'connect' | 'resume' | 'goal' | 'open' | 'site' | 'project' | 'journal' | 'linkAgent' | 'refresh' };

const COMMANDS = ['connect', 'resume', 'goal', 'open', 'site', 'project', 'journal', 'linkAgent', 'refresh'];
/** The webview isn't trusted: any unexpected message is dropped. */
export function parseMessage(value: unknown): ToHost | null {
  const message = value as { type?: unknown; layout?: unknown; days?: unknown; project?: unknown; command?: unknown } | null;
  if (message?.type === 'ready') return { type: 'ready' };
  if (message?.type === 'layout') return { type: 'layout', layout: cleanLayout(message.layout) };
  if (message?.type === 'report' && (message.days === 7 || message.days === 30)) {
    return { type: 'report', days: message.days, project: typeof message.project === 'string' && /^[0-9a-f-]{36}$/i.test(message.project) ? message.project : null };
  }
  if (message?.type === 'command' && COMMANDS.includes(String(message.command))) return { type: 'command', command: message.command } as ToHost;
  return null;
}
