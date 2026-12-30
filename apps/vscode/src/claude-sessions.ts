import { existsSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { settingsPath } from './claude-settings.ts';

const SESSION = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * True if this Claude Code session was started in this folder.
 * Claude Code keeps each session in a file named after it, in a folder named after the project. We only check that the file exists: it holds the
 * conversation, so it's never opened. Checked with version 2.1.358. A path of more than 200 characters gets a shortened name, which we don't guess.
 */
export function startedIn(folder: string, session: string, env: NodeJS.ProcessEnv = process.env): boolean {
  // The identifier comes from the server: it must never lead to another folder.
  if (!SESSION.test(session)) return false;
  let real = folder;
  try { real = realpathSync.native(folder); } catch { /* The folder may be gone. */ }
  return existsSync(join(dirname(settingsPath(env)), 'projects', real.replaceAll(/[^a-zA-Z0-9]/g, '-'), `${session}.jsonl`));
}
