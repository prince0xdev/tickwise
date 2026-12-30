import { t } from '@tickwise/core';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { readText, writePrivate } from './private-file.ts';

/** Claude Code's user settings. The ones of a repository are ignored for the OpenTelemetry export. */
export const settingsPath = (env: NodeJS.ProcessEnv = process.env) => join(env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'settings.json');

/** Only the measurements: numbers, no text. The key goes with them alone, never to another export the person may have. */
export function telemetryEnv(server: string, key: string): Record<string, string> {
  return {
    CLAUDE_CODE_ENABLE_TELEMETRY: '1',
    OTEL_METRICS_EXPORTER: 'otlp',
    OTEL_EXPORTER_OTLP_METRICS_PROTOCOL: 'http/json',
    OTEL_EXPORTER_OTLP_METRICS_ENDPOINT: `${server}/api/v1/otlp/v1/metrics`,
    OTEL_EXPORTER_OTLP_METRICS_HEADERS: `X-API-Key=${key}`,
    OTEL_METRICS_INCLUDE_ACCOUNT_UUID: 'false',
  };
}
const NAMES = Object.keys(telemetryEnv('', ''));
/** Written by 0.1.0-preview.1, which also linked the logs and shared the key with every export. */
const OLD = ['OTEL_LOGS_EXPORTER', 'OTEL_EXPORTER_OTLP_LOGS_ENDPOINT', 'OTEL_EXPORTER_OTLP_PROTOCOL', 'OTEL_EXPORTER_OTLP_HEADERS'];

type Settings = Record<string, unknown> & { env?: Record<string, string> };
export interface LinkState { linked: boolean; otherEndpoint: string | null }

/** The person's own variables, without ours. */
function ownEnv(env: Record<string, string> = {}): Record<string, string> {
  const old = env.OTEL_EXPORTER_OTLP_LOGS_ENDPOINT?.endsWith('/api/v1/otlp/v1/logs') ? OLD : [];
  return Object.fromEntries(Object.entries(env).filter(([name]) => !NAMES.includes(name) && !old.includes(name)));
}

export async function readSettings(path: string): Promise<Settings> {
  const text = await readText(path);
  if (!text.trim()) return {};
  const value: unknown = JSON.parse(text);
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(t('The settings file isn’t a JSON object.'));
  return value as Settings;
}

export function inspect(settings: Settings, server: string): LinkState {
  const env = settings.env ?? {};
  const wanted = telemetryEnv(server, '');
  const current = env.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT ?? env.OTEL_EXPORTER_OTLP_ENDPOINT;
  const linked = current === wanted.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT;
  return { linked, otherEndpoint: current && !linked ? current : null };
}

export async function link(path: string, server: string, key: string): Promise<void> {
  const settings = await readSettings(path);
  await write(path, { ...settings, env: { ...ownEnv(settings.env), ...telemetryEnv(server, key) } });
}

export async function unlink(path: string): Promise<void> {
  const settings = await readSettings(path);
  const env = ownEnv(settings.env);
  const { env: _old, ...rest } = settings;
  await write(path, Object.keys(env).length ? { ...rest, env } : rest);
}

const write = (path: string, settings: Settings) => writePrivate(path, `${JSON.stringify(settings, null, 2)}\n`);
