import { t } from '@tickwise/core';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { readText, writePrivate } from './private-file.ts';

/** Réglages utilisateur de Claude Code. Ceux d'un dépôt sont ignorés pour l'export OpenTelemetry. */
export const settingsPath = (env: NodeJS.ProcessEnv = process.env) => join(env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'settings.json');

export function telemetryEnv(server: string, key: string): Record<string, string> {
  return {
    CLAUDE_CODE_ENABLE_TELEMETRY: '1',
    OTEL_METRICS_EXPORTER: 'otlp',
    OTEL_LOGS_EXPORTER: 'otlp',
    OTEL_EXPORTER_OTLP_PROTOCOL: 'http/json',
    OTEL_EXPORTER_OTLP_METRICS_ENDPOINT: `${server}/api/v1/otlp/v1/metrics`,
    OTEL_EXPORTER_OTLP_LOGS_ENDPOINT: `${server}/api/v1/otlp/v1/logs`,
    OTEL_EXPORTER_OTLP_HEADERS: `X-API-Key=${key}`,
    OTEL_METRICS_INCLUDE_ACCOUNT_UUID: 'false',
  };
}
const NAMES = Object.keys(telemetryEnv('', ''));
/** Ces options enverraient des prompts, des réponses ou du code. */
const CONTENT = ['OTEL_LOG_USER_PROMPTS', 'OTEL_LOG_ASSISTANT_RESPONSES', 'OTEL_LOG_TOOL_DETAILS', 'OTEL_LOG_TOOL_CONTENT', 'OTEL_LOG_RAW_API_BODIES'];

type Settings = Record<string, unknown> & { env?: Record<string, string> };
export interface LinkState { linked: boolean; otherEndpoint: string | null; sendsContent: string[] }

export async function readSettings(path: string): Promise<Settings> {
  const text = await readText(path);
  if (!text.trim()) return {};
  const value: unknown = JSON.parse(text);
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(t('Le fichier de réglages n’est pas un objet JSON.'));
  return value as Settings;
}

export function inspect(settings: Settings, server: string): LinkState {
  const env = settings.env ?? {};
  const wanted = telemetryEnv(server, '');
  const current = env.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT ?? env.OTEL_EXPORTER_OTLP_LOGS_ENDPOINT ?? env.OTEL_EXPORTER_OTLP_ENDPOINT;
  const linked = current === wanted.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT;
  return { linked, otherEndpoint: current && !linked ? current : null, sendsContent: CONTENT.filter((name) => env[name] && env[name] !== '0' && env[name] !== 'false') };
}

export async function link(path: string, server: string, key: string): Promise<void> {
  const settings = await readSettings(path);
  await write(path, { ...settings, env: { ...settings.env, ...telemetryEnv(server, key) } });
}

export async function unlink(path: string): Promise<void> {
  const settings = await readSettings(path);
  const env = Object.fromEntries(Object.entries(settings.env ?? {}).filter(([name]) => !NAMES.includes(name)));
  const { env: _old, ...rest } = settings;
  await write(path, Object.keys(env).length ? { ...rest, env } : rest);
}

const write = (path: string, settings: Settings) => writePrivate(path, `${JSON.stringify(settings, null, 2)}\n`);
