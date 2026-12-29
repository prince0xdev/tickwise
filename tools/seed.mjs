/**
 * Lit des données de base dans un dossier et les transforme en heartbeats et en sessions du contrat.
 * Les dates sont relatives, donc les données restent toujours récentes. Format : docs/donnees-de-base.md
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as core from '../packages/core/src/index.ts';

const BEAT_SECONDS = 120;

/** Identifiant stable : relancer le serveur redonne les mêmes. */
export function stableId(text) {
  const hex = createHash('sha256').update(text).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/** Instant (secondes Unix) d'une heure locale « HH:MM » dans un fuseau. */
export function localTime(date, clock, timeZone) {
  const wanted = Date.parse(`${date}T${clock}:00Z`);
  const shown = (stamp) => {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).formatToParts(stamp).map((part) => [part.type, part.value]));
    return Date.parse(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:00Z`);
  };
  const first = wanted - (shown(wanted) - wanted);
  return (first - (shown(first) - wanted)) / 1000;
}

export function loadSeed(directory, now = Date.now()) {
  const read = (name, fallback) => {
    const path = join(directory, name);
    if (!existsSync(path)) return fallback;
    try { return JSON.parse(readFileSync(path, 'utf8')); } catch (error) { throw new Error(`${path} : JSON invalide. ${error.message}`); }
  };
  const seconds = Math.floor(now / 1000);
  const settings = { ...core.demoSettings, ...read('settings.json', {}) };
  const today = core.dayKey(seconds, settings.timezone);
  const startOf = (row, where) => {
    if (Number.isFinite(row.minutes_ago)) return seconds - row.minutes_ago * 60;
    if (!Number.isInteger(row.days_ago) || !/^\d{2}:\d{2}$/.test(row.start ?? '')) throw new Error(`${where} : il faut « minutes_ago », ou « days_ago » et « start » (HH:MM).`);
    return localTime(core.addDays(today, -row.days_ago), row.start, settings.timezone);
  };

  const heartbeats = read('activity.json', []).flatMap((block, index) => {
    const where = `activity.json, ligne ${index + 1}`;
    if (!block.project || !block.file || !(block.minutes > 0)) throw new Error(`${where} : « project », « file » et « minutes » sont obligatoires.`);
    const start = startOf(block, where);
    const end = Math.min(start + block.minutes * 60, seconds);
    const times = [];
    for (let time = start; time < end; time += BEAT_SECONDS) times.push(time);
    if (end > start) times.push(end);
    return times.map((time, position) => ({
      id: stableId(`${index}:${position}:${block.project}:${block.file}`), entity: block.file, type: 'file', time, category: block.category ?? 'coding',
      project: block.project, branch: block.branch ?? 'main', language: block.language ?? null, editor: block.editor ?? 'VS Code', machine: block.machine ?? 'poste-demo',
      is_write: position === times.length - 1,
      ...(position === times.length - 1 ? { human_lines_changed: block.human_lines ?? 0, ai_lines_changed: block.ai_lines ?? 0, unknown_lines_changed: block.unknown_lines ?? 0 } : {}),
    }));
  });

  const sessions = read('ai-sessions.json', []).flatMap((row, index) => {
    const where = `ai-sessions.json, ligne ${index + 1}`;
    if (!row.tool || !row.project) throw new Error(`${where} : « tool » et « project » sont obligatoires.`);
    const start = startOf(row, where);
    if (start > seconds) return [];
    const end = row.minutes ? Math.min(start + row.minutes * 60, seconds) : null;
    const iso = (value) => new Date(value * 1000).toISOString();
    return [{
      id: stableId(`session:${index}`), external_id: `base-${index}`, tool: row.tool, model: row.model ?? null, project: row.project, branch: row.branch ?? 'main',
      status: end ? 'ended' : 'active', started_at: iso(start), ended_at: end && iso(end), cost_usd: row.cost_usd ?? 0, lines_changed: row.lines ?? 0,
      tokens: { input: 0, output: 0, cache_read: 0, cache_write: 0, ...row.tokens },
    }];
  });

  const goals = read('goals.json', []).map(({ projects = [], ...goal }, index) => ({
    id: stableId(`goal:${index}`), languages: [], active: true, created_at: '2026-12-01T09:00:00Z', ...goal, project_ids: projects.map((name) => stableId(`project:${name}`)),
  }));
  return { settings, heartbeats, sessions, goals, projects: read('projects.json', []), team: read('team.json', null) };
}
