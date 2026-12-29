import { ApiError } from './client.ts';
import { t } from './locale.ts';
import { applyPrivacy, isTracked } from './privacy.ts';
import type { Heartbeat, HeartbeatBatchResult, Privacy } from './types.ts';

/** `path` sert aux exclusions, sur le poste. Il ne part jamais. Seul `beat` part, après masquage. */
export interface Entry { path: string; beat: Heartbeat }
/** File d'attente. VS Code la garde sur le disque, le navigateur dans son stockage. */
export interface EntryQueue { readonly size: number; first(count: number): Entry[]; remove(ids: ReadonlySet<string>): void }
export interface Backoff { failures: number; retryAt: number }

export const BATCH = 100;
const FIRST_DELAY = 5_000, LAST_DELAY = 15 * 60_000;

export type SendState = 'ok' | 'offline' | 'auth' | 'error';
export interface SentBatch { at: string; accepted: number; duplicates: number; rejected: number; errors: string[]; heartbeats: Heartbeat[] }
export interface SenderOptions {
  queue: EntryQueue;
  privacy: () => Promise<Privacy>;
  send: (heartbeats: Heartbeat[]) => Promise<HeartbeatBatchResult>;
  onSent?: (batch: SentBatch) => void;
  now?: () => number;
  random?: () => number;
  /** Attente en cours avant un redémarrage. Le navigateur arrête souvent l'extension. */
  resume?: Backoff;
}

/** Masque sur le poste. Les exclusions regardent le chemin complet, seul le chemin relatif part. */
export function maskEntry({ path, beat }: Entry, privacy: Privacy): Heartbeat | null {
  if (!isTracked(path.replaceAll('\\', '/'), privacy)) return null;
  return applyPrivacy(beat, { ...privacy, include: [], exclude: [] });
}

/** Vide la file par lots de 100. En cas d'échec, attend de plus en plus longtemps. */
export class Sender {
  readonly #options: SenderOptions;
  #running: Promise<void> | null = null;
  #failures = 0;
  #retryAt = 0;
  state: SendState = 'ok';
  message = '';

  constructor(options: SenderOptions) {
    this.#options = options;
    this.#failures = options.resume?.failures ?? 0;
    this.#retryAt = options.resume?.retryAt ?? 0;
  }

  get retryAt() { return this.#retryAt; }
  get backoff(): Backoff { return { failures: this.#failures, retryAt: this.#retryAt }; }

  /** `force` ignore le délai d'attente, après une reconnexion par exemple. */
  flush(force = false): Promise<void> {
    if (force) { this.#retryAt = 0; this.#failures = 0; }
    if (this.#running) return this.#running;
    if (this.#now() < this.#retryAt) return Promise.resolve();
    this.#running = this.#drain().finally(() => { this.#running = null; });
    return this.#running;
  }

  async #drain(): Promise<void> {
    const { queue } = this.#options;
    try {
      while (queue.size) {
        // Sans les réglages de masquage, rien ne part.
        const privacy = await this.#options.privacy();
        const entries = queue.first(BATCH);
        const masked = entries.map((entry) => ({ id: entry.beat.id, beat: maskEntry(entry, privacy) }));
        queue.remove(new Set(masked.filter((item) => !item.beat).map((item) => item.id)));
        const beats = masked.flatMap((item) => item.beat ?? []);
        if (beats.length) await this.#sendAll(beats);
      }
      this.#failures = 0;
      this.#retryAt = 0;
      this.state = 'ok';
      this.message = '';
    } catch (error) {
      this.#fail(error);
    }
  }

  async #sendAll(beats: Heartbeat[]): Promise<void> {
    let result: HeartbeatBatchResult;
    try {
      result = await this.#options.send(beats);
    } catch (error) {
      // Un lot refusé en entier est coupé en deux, pour isoler l'élément fautif sans perdre les autres.
      if (!(error instanceof ApiError) || ![400, 413, 422].includes(error.status)) throw error;
      if (beats.length > 1) {
        const middle = Math.ceil(beats.length / 2);
        await this.#sendAll(beats.slice(0, middle));
        await this.#sendAll(beats.slice(middle));
        return;
      }
      result = { accepted: 0, duplicates: 0, rejected: 1, results: [{ id: beats[0]!.id, status: 'rejected', error: error.message }] };
    }
    const answered = new Set(result.results.map((item) => item.id));
    if (!beats.some((beat) => answered.has(beat.id))) throw new Error(t('Le serveur n’a confirmé aucun envoi.'));
    this.#options.queue.remove(answered);
    this.#options.onSent?.({
      at: new Date(this.#now()).toISOString(), accepted: result.accepted, duplicates: result.duplicates, rejected: result.rejected,
      errors: result.results.flatMap((item) => item.error ? [item.error] : []), heartbeats: beats.filter((beat) => answered.has(beat.id)),
    });
  }

  #fail(error: unknown): void {
    this.#failures += 1;
    this.message = error instanceof Error ? error.message : String(error);
    const status = error instanceof ApiError ? error.status : 0;
    this.state = status === 401 || status === 403 ? 'auth' : status ? 'error' : 'offline';
    const delay = Math.min(LAST_DELAY, FIRST_DELAY * 2 ** (this.#failures - 1));
    const jitter = 0.8 + (this.#options.random ?? Math.random)() * 0.4;
    const asked = error instanceof ApiError ? (error.retryAfterSeconds ?? 0) * 1000 : 0;
    this.#retryAt = this.#now() + Math.max(asked, delay * jitter);
  }

  #now() { return (this.#options.now ?? Date.now)(); }
}
