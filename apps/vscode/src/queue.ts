import { appendFileSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Entry } from '@tickwise/core';

const NAME = /^file-(\d+)-[\w-]+\.jsonl$/;

/**
 * File durable sur disque. Chaque fenêtre a son fichier.
 * Une fenêtre qui démarre reprend les fichiers des fenêtres fermées.
 */
export class Queue {
  readonly #file: string;
  readonly #limit: number;
  #entries: Entry[] = [];

  constructor(folder: string, options: { pid?: number; limit?: number; isAlive?: (pid: number) => boolean } = {}) {
    const { pid = process.pid, limit = 50_000, isAlive = alive } = options;
    this.#limit = limit;
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    this.#file = join(folder, `file-${pid}-${Date.now().toString(36)}.jsonl`);
    for (const name of readdirSync(folder)) {
      const owner = Number(NAME.exec(name)?.[1]);
      if (!owner || (owner !== pid && isAlive(owner))) continue;
      const taken = join(folder, `${name}.${pid}.reprise`);
      try {
        renameSync(join(folder, name), taken); // Une seule fenêtre réussit le renommage.
        this.#entries.push(...parse(readFileSync(taken, 'utf8')));
        this.#save();
        rmSync(taken, { force: true });
      } catch { /* Reprise par une autre fenêtre. */ }
    }
    // Une reprise coupée en plein milieu laisse un fichier `.reprise` : on le relit aussi.
    for (const name of readdirSync(folder)) {
      const owner = Number(/\.(\d+)\.reprise$/.exec(name)?.[1]);
      if (!owner || (owner !== pid && isAlive(owner))) continue;
      try {
        const known = new Set(this.#entries.map((entry) => entry.beat.id));
        this.#entries.push(...parse(readFileSync(join(folder, name), 'utf8')).filter((entry) => !known.has(entry.beat.id)));
        this.#save();
        rmSync(join(folder, name), { force: true });
      } catch { /* Fichier déjà repris. */ }
    }
  }

  get size() { return this.#entries.length; }
  get entries(): readonly Entry[] { return this.#entries; }
  first(count: number): Entry[] { return this.#entries.slice(0, count); }

  add(entry: Entry): void {
    this.#entries.push(entry);
    if (this.#entries.length > this.#limit) { this.#entries.splice(0, this.#entries.length - this.#limit); this.#save(); }
    else appendFileSync(this.#file, `${JSON.stringify(entry)}\n`, { mode: 0o600 });
  }

  remove(ids: ReadonlySet<string>): void {
    if (!ids.size) return;
    this.#entries = this.#entries.filter((entry) => !ids.has(entry.beat.id));
    this.#save();
  }

  #save(): void {
    if (!this.#entries.length) { rmSync(this.#file, { force: true }); return; }
    writeFileSync(`${this.#file}.tmp`, this.#entries.map((entry) => `${JSON.stringify(entry)}\n`).join(''), { mode: 0o600 });
    renameSync(`${this.#file}.tmp`, this.#file);
  }
}

/** Une ligne coupée par un arrêt brutal est ignorée, les autres restent. */
function parse(text: string): Entry[] {
  return text.split('\n').flatMap((line) => {
    try {
      const entry = JSON.parse(line) as Entry;
      return typeof entry?.beat?.id === 'string' && typeof entry.path === 'string' ? [entry] : [];
    } catch { return []; }
  });
}

function alive(pid: number): boolean {
  try { process.kill(pid, 0); return true; } catch (error) { return (error as NodeJS.ErrnoException).code === 'EPERM'; }
}
