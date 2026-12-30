import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { copilotCommand, copilotEnv, findCopilot } from '../src/copilot.ts';

describe('Copilot CLI', () => {
  it('only sends the metrics, and drops what the terminal would inherit', () => {
    const env = copilotEnv('https://x.test', 'tw_key', { HOME: '/home/ada', OTEL_EXPORTER_OTLP_ENDPOINT: 'https://other.test', OTEL_TRACES_EXPORTER: 'otlp', COPILOT_OTEL_CAPTURE_CONTENT: 'true', COPILOT_MODEL: 'x' });
    const kept = Object.entries(env).filter(([, value]) => value !== null);
    expect(kept.filter(([, value]) => value!.includes('x.test'))).toEqual([['OTEL_EXPORTER_OTLP_METRICS_ENDPOINT', 'https://x.test/api/v1/otlp/v1/metrics']]);
    expect(kept.filter(([, value]) => value!.includes('tw_key')).map(([name]) => name)).toEqual(['OTEL_EXPORTER_OTLP_HEADERS']);
    for (const name of ['OTEL_EXPORTER_OTLP_ENDPOINT', 'OTEL_EXPORTER_OTLP_TRACES_ENDPOINT', 'OTEL_EXPORTER_OTLP_LOGS_ENDPOINT', 'OTEL_TRACES_EXPORTER', 'COPILOT_OTEL_CAPTURE_CONTENT']) expect(env[name], name).toBeNull();
    expect(env.OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT).toBe('false');
    expect(env).not.toHaveProperty('HOME');
    expect(env).not.toHaveProperty('COPILOT_MODEL');
  });
  it.skipIf(process.platform === 'win32')('finds the program in the PATH, never in a relative folder', () => {
    const root = mkdtempSync(join(tmpdir(), 'tickwise-')), good = join(root, 'bin'), bad = join(root, 'plain');
    for (const folder of [good, bad]) { mkdirSync(folder); writeFileSync(join(folder, 'copilot'), '#!/bin/sh\n'); }
    chmodSync(join(good, 'copilot'), 0o755); chmodSync(join(bad, 'copilot'), 0o644);
    expect(findCopilot({ PATH: [bad, join(root, 'absent'), good].join(delimiter) })).toBe(join(good, 'copilot'));
    expect(findCopilot({ PATH: ['', '.', relative(process.cwd(), good)].join(delimiter) })).toBeNull();
    expect(findCopilot({})).toBeNull();
  });
  it('starts npm’s file through cmd.exe on Windows', () => {
    expect(copilotCommand('C:\\Program Files\\npm\\copilot.cmd', {})).toEqual({ shellPath: 'cmd.exe', shellArgs: '/d /s /c ""C:\\Program Files\\npm\\copilot.cmd""' });
    expect(copilotCommand('/usr/bin/copilot')).toEqual({ shellPath: '/usr/bin/copilot', shellArgs: [] });
  });
});
