import { t } from '@tickwise/core';
import { inspect, link, readSettings, settingsPath, unlink } from './claude-settings.ts';
import { codexPath, inspectCodex, linkCodex, unlinkCodex } from './codex-settings.ts';
import { readText } from './private-file.ts';

/** Un agent que l'extension sait relier : elle règle son export OpenTelemetry, rien d'autre. */
export interface Agent {
  name: string;
  path: () => string;
  look: (path: string, server: string) => Promise<{ linked: boolean; warnings: string[] }>;
  link: (path: string, server: string, key: string) => Promise<void>;
  unlink: (path: string) => Promise<void>;
  /** Ce qui partira, dit avant d'accepter. */
  sends: (server: string) => string;
}

export const AGENTS: Agent[] = [
  {
    name: 'Claude Code', path: settingsPath, link, unlink,
    sends: (server) => t('Claude Code enverra ses sessions, ses tokens et ses coûts à {0}. Ni prompt, ni réponse, ni code.', server),
    look: async (path, server) => {
      const { linked, otherEndpoint, sendsContent } = inspect(await readSettings(path), server);
      return { linked, warnings: [
        otherEndpoint && t('Attention : cet export part aujourd’hui vers {0}. Il sera remplacé.', otherEndpoint),
        sendsContent.length && t('Attention : {0} est actif dans ce fichier. Du contenu partirait aussi. Retire-le avant de continuer.', sendsContent.join(', ')),
      ].filter((text) => typeof text === 'string' && text !== '') as string[] };
    },
  },
  {
    name: 'Codex', path: codexPath, link: linkCodex, unlink: unlinkCodex,
    sends: (server) => [
      t('Codex enverra ses tokens, ses modèles et ses durées à {0}, avec quelques mesures techniques. Ni prompt, ni commande, ni code.', server),
      t('Codex ne dit pas sur quel projet il travaille : son temps apparaîtra sans projet.'),
    ].join(' '),
    look: async (path, server) => {
      const { linked, ours, other, sendsContent } = inspectCodex(await readText(path), server);
      return { linked, warnings: [
        ...(ours && !linked ? [t('L’ancienne adresse de Tickwise sera remplacée.')] : []),
        ...(other ? [t('Attention : « metrics_exporter » est déjà réglé vers {0}. Retire cette ligne du fichier avant de continuer.', other)] : []),
        ...(sendsContent ? [t('Attention : les journaux de Codex partent aussi vers Tickwise, avec tes commandes et leur résultat. Retire « exporter » du fichier.')] : []),
      ] };
    },
  },
];
