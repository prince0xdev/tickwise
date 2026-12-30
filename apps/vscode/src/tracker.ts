import { randomUUID } from 'node:crypto';
import type { Category, Entry } from '@tickwise/core';
import type { LineCount } from './lines.ts';

export const SAME_FILE_SECONDS = 120;

export interface Activity {
  /** Full path, used on the computer for exclusions. It never leaves. */
  path: string;
  /** Path from the project's root. This is the one that leaves, after masking. */
  entity: string;
  project: string | null; branch: string | null; language: string | null; category: Category;
  machine: string | null; editor: string; lines: number; line: number; column: number; isWrite: boolean;
}

/** Decides when an activity deserves a heartbeat: another file, a save, or 2 minutes gone by. */
export class Tracker {
  #last: { path: string; time: number } | null = null;

  isDue(path: string, isWrite: boolean, time: number): boolean {
    return isWrite || this.#last?.path !== path || time - this.#last.time >= SAME_FILE_SECONDS;
  }

  record(activity: Activity, count: LineCount, time: number): Entry {
    this.#last = { path: activity.path, time };
    return {
      path: activity.path,
      beat: {
        id: randomUUID(), entity: activity.entity, type: 'file', time, category: activity.category,
        project: activity.project, branch: activity.branch, language: activity.language, editor: activity.editor, machine: activity.machine,
        is_write: activity.isWrite, lines: activity.lines, line_number: activity.line, cursor_position: activity.column,
        human_lines_changed: count.human, unknown_lines_changed: count.unknown,
      },
    };
  }

  /** After a pause, the same file must start again right away. */
  reset(): void { this.#last = null; }
}

export function categoryOf(entity: string, language: string, debugging: boolean): Category {
  if (debugging) return 'debugging';
  if (/(^|\/)(tests?|spec|__tests__|e2e)\/|[._-](test|spec|cy)\.[^/]+$|(^|\/)(test_[^/]+\.py|conftest\.py)$|Tests?\.(php|java|kt|cs)$/.test(entity)) return 'writing_tests';
  if (['markdown', 'restructuredtext', 'asciidoc', 'latex', 'mdx'].includes(language)) return 'writing_docs';
  return 'coding';
}
