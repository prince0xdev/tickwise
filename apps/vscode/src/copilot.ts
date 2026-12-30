import { accessSync, constants, statSync } from 'node:fs';
import { delimiter, isAbsolute, join } from 'node:path';

type Env = Record<string, string | undefined>;

/** Finds the program in the PATH. Relative folders are skipped: a project must not be able to provide its own `copilot`. */
export function findCopilot(env: Env = process.env, platform: NodeJS.Platform = process.platform): string | null {
  const names = platform === 'win32' ? ['copilot.exe', 'copilot.cmd', 'copilot.bat'] : ['copilot'];
  for (const folder of (env.PATH ?? env.Path ?? '').split(delimiter)) {
    if (!isAbsolute(folder)) continue;
    for (const name of names) {
      const path = join(folder, name);
      try { if (statSync(path).isFile()) { accessSync(path, constants.X_OK); return path; } } catch { /* Not in this folder. */ }
    }
  }
  return null;
}

/**
 * The variables of the terminal that runs Copilot, and of it alone: it has no settings file for its export.
 * - Only the metrics leave. Copilot's traces name the repository, the branch and the commit, whatever the options.
 * - `null` removes a variable. An address inherited from elsewhere would turn the traces on, or receive the key.
 * - Copilot removes these variables before it runs a command, so the key doesn't reach the programs it starts.
 */
export function copilotEnv(server: string, key: string, env: Env = process.env): Record<string, string | null> {
  const inherited = Object.keys(env).filter((name) => /^(COPILOT_)?OTEL_/i.test(name));
  return {
    ...Object.fromEntries([...inherited, 'OTEL_EXPORTER_OTLP_ENDPOINT', 'OTEL_EXPORTER_OTLP_TRACES_ENDPOINT', 'OTEL_EXPORTER_OTLP_LOGS_ENDPOINT', 'OTEL_RESOURCE_ATTRIBUTES', 'OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT'].map((name) => [name, null])),
    COPILOT_OTEL_ENABLED: 'true',
    COPILOT_OTEL_CAPTURE_IDENTITY: 'false',
    OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT: 'false',
    OTEL_EXPORTER_OTLP_PROTOCOL: 'http/json',
    OTEL_EXPORTER_OTLP_METRICS_ENDPOINT: `${server}/api/v1/otlp/v1/metrics`,
    OTEL_EXPORTER_OTLP_HEADERS: `X-API-Key=${key}`,
  };
}

/** On Windows, npm installs a `.cmd` file, which only `cmd.exe` can start. */
export function copilotCommand(path: string, env: Env = process.env): { shellPath: string; shellArgs: string | string[] } {
  return /\.(cmd|bat)$/i.test(path) ? { shellPath: env.ComSpec ?? 'cmd.exe', shellArgs: `/d /s /c ""${path}""` } : { shellPath: path, shellArgs: [] };
}
