import type { Category, Heartbeat, Privacy } from './types.ts';

/**
 * What the tools of WakaTime send and expect, checked with wakatime-cli 1.139.
 * They refuse a key that isn't a UUID, version 4: a `tw_…` key never leaves the computer.
 */
export const isWakatimeKey = (key: string) => /^(waka_)?[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(key);

const CATEGORIES: Record<string, Category> = {
  coding: 'coding', 'ai coding': 'ai_coding', debugging: 'debugging', building: 'building', 'running tests': 'running_tests', 'writing tests': 'writing_tests',
  'code reviewing': 'code_reviewing', 'writing docs': 'writing_docs', browsing: 'browsing', meeting: 'meeting',
};
const EDITORS: Record<string, string> = {
  vscode: 'VS Code', cursor: 'Cursor', windsurf: 'Windsurf', vim: 'Vim', neovim: 'Neovim', emacs: 'Emacs', sublime: 'Sublime Text', xcode: 'Xcode', zed: 'Zed', 'visualstudio': 'Visual Studio',
  intellijidea: 'IntelliJ IDEA', phpstorm: 'PhpStorm', webstorm: 'WebStorm', pycharm: 'PyCharm', goland: 'GoLand', rubymine: 'RubyMine', clion: 'CLion', rider: 'Rider', androidstudio: 'Android Studio',
};

/** `wakatime/1.139 (linux-6.8-x86_64) go1.27 vim/9.1 vim-wakatime/11.0` gives "Vim". */
export function wakatimeEditor(agent: unknown): string | null {
  const after = typeof agent === 'string' ? /\) \S+ (.+)$/.exec(agent)?.[1] : undefined;
  const name = after?.split(' ').find((part) => !/-wakatime\//i.test(part))?.split('/')[0] ?? after?.split('-wakatime/')[0];
  if (!name || /^unknown$/i.test(name)) return null;
  return EDITORS[name.toLowerCase()] ?? name;
}

const words = (value: unknown, limit = 255) => (typeof value === 'string' && value ? value.slice(0, limit) : null);
const whole = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? Math.abs(Math.round(value)) : null);

/**
 * One of their heartbeats, in our words, without its identifier: theirs have none.
 * Only what we know is read. Dependencies, for example, are never kept.
 */
export function readWakatimeHeartbeat(raw: unknown, machine: string | null = null): Omit<Heartbeat, 'id'> | null {
  const beat = (raw ?? {}) as Record<string, unknown>;
  let entity = words(beat.entity, 2048);
  if (!entity || typeof beat.time !== 'number' || !Number.isFinite(beat.time)) return null;
  // A page's address says more than we ask for: only its site is kept.
  const site = beat.type === 'url' || beat.type === 'domain';
  if (site) entity = /^(?:[a-z]+:\/\/)?(?:[^/?#@]*@)?([^/?#:]+)/i.exec(entity)?.[1] ?? null;
  if (!entity) return null;
  const theirs = beat.category ?? 'coding';
  return {
    entity, type: site ? 'domain' : beat.type === 'file' || beat.type === undefined ? 'file' : 'app', time: beat.time,
    category: typeof theirs === 'string' ? CATEGORIES[theirs.replaceAll('_', ' ')] ?? 'other' : 'other',
    project: words(beat.project), branch: words(beat.branch), language: words(beat.language), editor: wakatimeEditor(beat.user_agent) ?? words(beat.editor), machine: words(beat.machine) ?? machine,
    is_write: beat.is_write === true, lines: whole(beat.lines), line_number: whole(beat.lineno), cursor_position: whole(beat.cursorpos),
    // Only when the tool says so itself. Otherwise the origin stays unknown.
    human_lines_changed: whole(beat.human_line_changes), ai_lines_changed: whole(beat.ai_line_changes),
  };
}

/** A length of time as their tools read it. Always in English: it is a format, not a text of ours. */
export function wakatimeTime(seconds: number) {
  const total = Math.max(0, Math.round(seconds)), hours = Math.floor(total / 3600), minutes = Math.floor((total % 3600) / 60);
  const count = (value: number, unit: string) => `${value} ${unit}${value === 1 ? '' : 's'}`;
  const text = [hours > 0 && count(hours, 'hr'), minutes > 0 && count(minutes, 'min')].filter(Boolean).join(' ') || count(total, 'sec');
  return { total_seconds: total, text, digital: `${hours}:${String(minutes).padStart(2, '0')}`, decimal: (Math.floor(total / 36) / 100).toFixed(2), hours, minutes };
}

/** The content of `~/.wakatime.cfg`. Their tools don't read our masking rules, so the same choices are written there. */
export function wakatimeConfig(address: string, key: string, privacy: Pick<Privacy, 'hide_file_names' | 'hide_branch_names' | 'hide_project_names'>): string {
  return [
    '[settings]', `api_url = ${address}`, `api_key = ${key}`, 'hide_project_folder = true', 'hide_dependencies = true',
    privacy.hide_file_names && 'hide_file_names = true', privacy.hide_branch_names && 'hide_branch_names = true', privacy.hide_project_names && 'hide_project_names = true',
  ].filter(Boolean).join('\n');
}
