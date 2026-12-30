import { words } from '@tickwise/core';

/** A request in the documentation is written once, then shown for each terminal: they don't quote text the same way. */
export const TERMINALS = words({ unix: 'macOS, Linux, Git Bash', powershell: 'PowerShell', cmd: 'Command Prompt' } as const);
export type Terminal = keyof typeof TERMINALS;

const HEADER = 'X-API-Key', KEY = 'tw_test_demo';
/** The address `pnpm demo` shows. */
const SERVER = 'http://127.0.0.1:8000';

export interface Fresh { uuid: string; now: number }

/**
 * ```http
 * POST /api/v1/heartbeats/batch
 *
 * { "id": "{{uuid}}", "time": {{now}} }
 * ```
 * The identifier and the time are filled in here: no terminal needs its own tool for them.
 */
export function requestFor(terminal: Terminal, source: string, { uuid, now }: Fresh): string {
  const [first, ...rest] = source.split('\n'), [method, path] = first!.split(' '), url = `"${SERVER}${path}"`;
  const json = rest.join('\n').trim().replaceAll('{{uuid}}', uuid).replaceAll('{{now}}', String(now));
  const short = json && JSON.stringify(JSON.parse(json));
  if (json && /['%!^&|<>$`\\]|[^\x20-\x7e\n]/.test(json)) throw new Error(`${first}: this character doesn’t survive in every terminal.`);
  if (terminal === 'powershell') return [
    'Invoke-RestMethod', method !== 'GET' && `-Method ${method}`, `-Headers @{ "${HEADER}" = "${KEY}" }`, json && `-ContentType "application/json" -Body '${short}'`, `-Uri ${url}`, '| ConvertTo-Json -Depth 10',
  ].filter(Boolean).join(' ');
  const parts = [`curl ${method === 'PUT' ? '-X PUT ' : ''}-H "${HEADER}: ${KEY}"`, json && '-H "Content-Type: application/json"', json && (terminal === 'cmd' ? `-d "${short.replaceAll('"', '\\"')}"` : `-d '${json}'`), url].filter(Boolean);
  // The Command Prompt has no reliable way to continue a line.
  return parts.join(terminal === 'cmd' ? ' ' : ' \\\n  ');
}

const STORED = 'tickwise-terminal', CHANGED = 'tickwise-terminal';
/** The last choice, else the usual terminal of this computer. */
export function currentTerminal(): Terminal {
  try { const kept = localStorage.getItem(STORED); if (kept && kept in TERMINALS) return kept as Terminal; } catch { /* Storage can be blocked. */ }
  return navigator.userAgent.includes('Windows') ? 'powershell' : 'unix';
}
/** Every request on the page follows. */
export function chooseTerminal(terminal: Terminal) {
  try { localStorage.setItem(STORED, terminal); } catch { /* It then only lasts for this page. */ }
  dispatchEvent(new CustomEvent(CHANGED, { detail: terminal }));
}
export function onTerminal(listener: (terminal: Terminal) => void) {
  const heard = (event: Event) => listener((event as CustomEvent<Terminal>).detail);
  addEventListener(CHANGED, heard);
  return () => removeEventListener(CHANGED, heard);
}
/** Works without https too, unlike `crypto.randomUUID`. */
export function fresh(): Fresh {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40; bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return { uuid: hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5'), now: Math.floor(Date.now() / 1000) };
}
