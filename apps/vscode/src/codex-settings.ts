import { t } from '@tickwise/core';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { parse } from 'smol-toml';
import { readText, writePrivate } from './private-file.ts';

/** Réglages utilisateur de Codex. Ceux d'un dépôt ne peuvent pas régler l'export OpenTelemetry. */
export const codexPath = (env: NodeJS.ProcessEnv = process.env) => join(env.CODEX_HOME || join(homedir(), '.codex'), 'config.toml');

/**
 * Seules les mesures sont reliées : des nombres, sans texte.
 * Les journaux de Codex (`exporter`) contiennent les commandes lancées, leur résultat et l'email du compte. Ne jamais les relier.
 */
const line = (server: string, key: string) => `metrics_exporter = { otlp-http = { endpoint = ${JSON.stringify(metricsEndpoint(server))}, protocol = "json", headers = { "X-API-Key" = ${JSON.stringify(key)} } } }`;
const metricsEndpoint = (server: string) => `${server}/api/v1/otlp/v1/metrics`;
const START = '# >>> Tickwise', END = '# <<< Tickwise';
const BLOCK = new RegExp(`^${START}[^\\n]*\\n(?:[^\\n]*\\n)*?${END}[^\\n]*(?:\\n|$)`, 'gm');

type Exporter = string | { 'otlp-http'?: { endpoint?: string }; 'otlp-grpc'?: { endpoint?: string } };
type Config = Record<string, unknown> & { otel?: Record<string, unknown> & { metrics_exporter?: Exporter; exporter?: Exporter } };
export interface CodexState { linked: boolean; ours: boolean; other: string | null; sendsContent: boolean }

const endpointOf = (exporter?: Exporter) => (typeof exporter === 'object' ? exporter['otlp-http']?.endpoint ?? exporter['otlp-grpc']?.endpoint ?? '?' : exporter ?? null);
const strip = (text: string) => text.replace(BLOCK, '');
const load = (text: string) => parse(text) as Config;

export function inspectCodex(text: string, server: string): CodexState {
  const config = load(text), current = endpointOf(config.otel?.metrics_exporter);
  const ours = strip(text) !== text;
  return { linked: ours && current === metricsEndpoint(server), ours, other: ours ? null : current, sendsContent: endpointOf(config.otel?.exporter)?.startsWith(`${server}/`) ?? false };
}

/** Le reste des réglages, sans notre export. Une table `otel` vide ne change rien : elle ne compte pas. */
function rest(text: string): Config {
  const config = load(text);
  if (config.otel) { delete config.otel.metrics_exporter; if (!Object.keys(config.otel).length) delete config.otel; }
  return config;
}

/** Ajoute l'export sans toucher aux commentaires. Le résultat est relu : si autre chose a bougé, rien n'est écrit. */
export function addExport(text: string, server: string, key: string): string {
  const base = strip(text);
  if (load(base).otel?.metrics_exporter !== undefined) throw new Error(t('« metrics_exporter » est déjà réglé dans ce fichier. Retire cette ligne, puis recommence.'));
  const header = /^[ \t]*\[[ \t]*otel[ \t]*\][^\n]*(?:\n|$)/m.exec(base);
  const start = `${START} : ${t('écrit par l’extension, « Délier » le retire')}`;
  let after: string;
  if (header) {
    const at = header.index + header[0].length, before = base.slice(0, at);
    after = `${before}${before.endsWith('\n') ? '' : '\n'}${start}\n${line(server, key)}\n${END}\n${base.slice(at)}`;
  } else after = `${base}${base && !base.endsWith('\n') ? '\n' : ''}${start}\n[otel]\n${line(server, key)}\n${END}\n`;
  return checked(base, after);
}

export const removeExport = (text: string) => checked(text, strip(text));

function checked(before: string, after: string): string {
  let same = false;
  try { same = isDeepStrictEqual(rest(before), rest(after)); } catch { /* Le résultat n'est plus du TOML valable. */ }
  if (!same) throw new Error(t('Ce fichier ne peut pas être modifié sans risque. Rien n’a été changé.'));
  return after;
}

export const linkCodex = async (path: string, server: string, key: string) => writePrivate(path, addExport(await readText(path), server, key));
export const unlinkCodex = async (path: string) => writePrivate(path, removeExport(await readText(path)));
