'use client';

import type { ReactNode } from 'react';
import { Button } from '@heroui/react';
import { t } from '@tickwise/core';
import { Download, Share, SquarePlus } from 'lucide-react';
import { install, type Install, useInstall } from '@/lib/use-install';
import { Tag } from '../../forms';
import { LinkButton, Panel } from '../../ui';

const SOURCE = 'https://github.com/prince0xdev/tickwise/tree/main/apps';

export function AppSettings() {
  const state = useInstall();
  return (
    <div className="grid gap-5">
      <Panel title={t('Sur ton téléphone et ton ordinateur')} hint={t('Tickwise s’ouvre alors dans sa propre fenêtre, avec son icône.')}>
        <div className="min-h-12">{state && <InstallSteps state={state} />}</div>
      </Panel>
      <Panel index={1} title={t('Dans VS Code')} hint={t('Mesure ton code et montre ta journée dans l’éditeur.')}>
        <Actions guide="vscode"><LinkButton href="/appareil">{t('Connecter VS Code')}</LinkButton></Actions>
      </Panel>
      <Panel index={2} title={t('Dans ton navigateur')} hint={t('Mesure ton travail sur les sites que tu choisis, et sur aucun autre.')}>
        <Actions guide="browser"><LinkButton href="/appareil?pour=navigateur">{t('Connecter ce navigateur')}</LinkButton></Actions>
      </Panel>
    </div>
  );
}

const Actions = ({ guide, children }: { guide: 'vscode' | 'browser'; children: ReactNode }) => (
  <>
    <div className="flex flex-wrap gap-3">{children}<LinkButton href={`${SOURCE}/${guide}`} target="_blank" rel="noreferrer" variant="outline">{t('Installer l’extension')}</LinkButton></div>
    <p className="mt-4 text-[0.9375rem] text-muted">{t('Elle n’est pas encore dans les boutiques : le guide explique comment l’installer.')}</p>
  </>
);

function InstallSteps({ state }: { state: Install }) {
  if (state === 'installed') return <p className="flex flex-wrap items-center gap-3"><Tag tone="good">{t('Installé')}</Tag>{t('Cherche l’icône Tickwise parmi tes applications.')}</p>;
  if (state === 'ready') return <Button size="lg" onPress={() => void install()}><Download size={18} aria-hidden="true" />{t('Installer Tickwise')}</Button>;
  if (state === 'insecure') return <p className="max-w-[60ch]">{t('Ton navigateur n’installe que les sites en https. Mets ton serveur derrière une adresse https, puis reviens ici.')}</p>;
  if (state === 'ios') return (
    <ol className="grid gap-3">
      <li className="flex items-center gap-3"><Share size={20} aria-hidden="true" className="shrink-0" />{t('Touche Partager dans la barre du navigateur.')}</li>
      <li className="flex items-center gap-3"><SquarePlus size={20} aria-hidden="true" className="shrink-0" />{t('Choisis « Sur l’écran d’accueil ».')}</li>
    </ol>
  );
  return <p className="max-w-[60ch]">{t('Ouvre le menu de Chrome ou Edge et choisis « Installer Tickwise ». Dans Safari sur Mac, c’est Fichier, puis « Ajouter au Dock ».')}</p>;
}
