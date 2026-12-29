import type { Category } from '@tickwise/core';
import { SAME_FILE_SECONDS } from './tracker.ts';

/** A dev server never ends: past this time, a task no longer counts. */
export const TASK_LIMIT_SECONDS = 15 * 60;
export type TaskKind = Extract<Category, 'building' | 'running_tests'>;

/** Only the group chosen in the task's settings is read. Never its name, command or output. */
export function kindOfTask({ isBackground, group }: { isBackground: boolean; group?: { id: string } }): TaskKind | null {
  if (isBackground) return null;
  return group?.id === 'build' ? 'building' : group?.id === 'test' ? 'running_tests' : null;
}

/** Decides when a running build or test deserves a heartbeat. Typing always comes first. */
export class TaskWatch {
  readonly #running = new Map<unknown, { kind: TaskKind; start: number }>();
  /** The task the last heartbeat was about. */
  #open: TaskKind | null = null;
  #last = -Infinity;

  start(id: unknown, kind: TaskKind, time: number): void {
    this.#running.set(id, { kind, start: time });
    this.#last = -Infinity;
  }
  end(id: unknown): void { this.#running.delete(id); }

  /** The person just worked in a file: that time is theirs, not the task's. */
  worked(time: number): void { this.#open = null; this.#last = time; }

  /** What to send now: the task, `done` to hand the time back to the file, or nothing. */
  next(time: number, focused: boolean): TaskKind | 'done' | null {
    const kind = focused ? this.#current(time) : null;
    if (kind) {
      if (time - this.#last < SAME_FILE_SECONDS && (!this.#open || this.#open === kind)) return null;
      this.#open = kind;
      this.#last = time;
      return kind;
    }
    if (!this.#open) return null;
    this.#open = null;
    this.#last = -Infinity;
    return 'done';
  }

  /** The latest task started, among those that may still count. */
  #current(time: number): TaskKind | null {
    return [...this.#running.values()].filter(({ start }) => time - start < TASK_LIMIT_SECONDS).at(-1)?.kind ?? null;
  }
}
