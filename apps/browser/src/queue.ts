import type { Entry, EntryQueue } from '@tickwise/core';

/** A queue kept in the browser's storage, to survive when the browser stops. */
export class Queue implements EntryQueue {
  #entries: Entry[];
  readonly #save: (entries: readonly Entry[]) => void;
  readonly #limit: number;

  constructor(entries: readonly Entry[], save: (entries: readonly Entry[]) => void, limit = 15_000) {
    this.#entries = [...entries];
    this.#save = save;
    this.#limit = limit;
  }

  get size() { return this.#entries.length; }
  first(count: number): Entry[] { return this.#entries.slice(0, count); }
  add(entry: Entry): void { this.#entries = [...this.#entries, entry].slice(-this.#limit); this.#save(this.#entries); }
  remove(ids: ReadonlySet<string>): void {
    if (!ids.size) return;
    this.#entries = this.#entries.filter((entry) => !ids.has(entry.beat.id));
    this.#save(this.#entries);
  }
  clear(): void { this.#entries = []; this.#save(this.#entries); }
}
