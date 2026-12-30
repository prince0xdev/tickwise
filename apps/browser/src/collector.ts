import type { Entry } from '@tickwise/core';
import type { Visit } from './sites.ts';

export const SAME_SITE_SECONDS = 120;
export interface Where { editor: string; machine: string | null }

/** Decides when a visit deserves a heartbeat: another site, another project, or 2 minutes gone by. */
export class Collector {
  #last: { key: string; time: number } | null = null;

  record(visit: Visit, where: Where, time: number): Entry | null {
    const key = [visit.site, visit.project, visit.category].join('\n');
    if (this.#last?.key === key && time - this.#last.time < SAME_SITE_SECONDS) return null;
    this.#last = { key, time };
    return {
      path: visit.project ? `${visit.site}/${visit.project}` : visit.site,
      beat: { id: crypto.randomUUID(), entity: visit.site, type: 'domain', time, category: visit.category, project: visit.project, branch: null, language: null, editor: where.editor, machine: where.machine, is_write: false },
    };
  }

  /** After a pause or a site that isn't measured, the same site must start again right away. */
  reset(): void { this.#last = null; }
}
