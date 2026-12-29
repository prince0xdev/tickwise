import type { SentBatch, Today } from '@tickwise/core';

/** `none` : pas connecté. `waiting` : le code attend ton accord sur le site. */
export type Status = 'none' | 'waiting' | 'ok' | 'paused' | 'offline' | 'auth' | 'error';
export interface Snapshot { server: string; today: Today; here: number; timezone: string; at: number }

export interface State {
  status: Status;
  message: string;
  server: string;
  site: string;
  code: string | null;
  sites: string[];
  /** Sites de la liste que le navigateur ne laisse plus lire. */
  blocked: string[];
  machine: string;
  browser: string;
  paused: boolean;
  pending: number;
  sent: SentBatch[];
  snapshot: Snapshot | null;
}

/** Ce qui attend un accord du navigateur. Sa fenêtre peut fermer celle de Tickwise : le moteur finit alors tout seul. */
export type Want = { type: 'site'; sites: string[] } | { type: 'connect'; server: string; key?: string };
export type Message =
  | { type: 'state' } | { type: 'want'; want: Want } | { type: 'go' } | { type: 'forget' } | { type: 'removeSite'; site: string }
  | { type: 'pause'; paused: boolean } | { type: 'machine'; name: string } | { type: 'refresh' } | { type: 'cancel' } | { type: 'disconnect' };
export type Answer = { state: State } | { error: string };

export const DEMO = { server: 'http://127.0.0.1:8000', key: 'tw_test_demo' };
