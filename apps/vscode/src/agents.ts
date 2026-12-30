import { t } from '@tickwise/core';
import { inspect, link, readSettings, settingsPath, unlink } from './claude-settings.ts';
import { codexPath, inspectCodex, linkCodex, unlinkCodex } from './codex-settings.ts';
import { readText } from './private-file.ts';

/** An agent the extension can link: it sets up its OpenTelemetry export, nothing else. */
export interface Agent {
  name: string;
  path: () => string;
  look: (path: string, server: string) => Promise<{ linked: boolean; warnings: string[] }>;
  link: (path: string, server: string, key: string) => Promise<void>;
  unlink: (path: string) => Promise<void>;
  /** What will be sent, said before accepting. */
  sends: (server: string) => string;
}

export const AGENTS: Agent[] = [
  {
    name: 'Claude Code', path: settingsPath, link, unlink,
    sends: (server) => t('Claude Code will send its sessions, tokens and costs to {0}. No prompts, no answers, no code.', server),
    look: async (path, server) => {
      const { linked, otherEndpoint, sendsContent } = inspect(await readSettings(path), server);
      return { linked, warnings: [
        otherEndpoint && t('Warning: this export currently goes to {0}. It will be replaced.', otherEndpoint),
        sendsContent.length && t('Warning: {0} is enabled in this file. Content would be sent too. Remove it before you continue.', sendsContent.join(', ')),
      ].filter((text) => typeof text === 'string' && text !== '') as string[] };
    },
  },
  {
    name: 'Codex', path: codexPath, link: linkCodex, unlink: unlinkCodex,
    sends: (server) => [
      t('Codex will send its tokens, models and durations to {0}, along with a few technical measurements. No prompts, no commands, no code.', server),
      t('Codex doesn’t say which project it’s working on, so its time will show up without a project.'),
    ].join(' '),
    look: async (path, server) => {
      const { linked, ours, other, sendsContent } = inspectCodex(await readText(path), server);
      return { linked, warnings: [
        ...(ours && !linked ? [t('The old Tickwise address will be replaced.')] : []),
        ...(other ? [t('Warning: “metrics_exporter” is already set to {0}. Remove that line from the file before you continue.', other)] : []),
        ...(sendsContent ? [t('Warning: Codex logs also go to Tickwise, with your commands and their output. Remove “exporter” from the file.')] : []),
      ] };
    },
  },
];
