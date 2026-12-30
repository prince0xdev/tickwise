'use client';

import type { ReactNode } from 'react';
import { Button } from '@heroui/react';
import { t } from '@tickwise/core';
import { Download, Share, SquarePlus } from 'lucide-react';
import { install, type Install, useInstall } from '@/lib/use-install';
import { Tag } from '../../forms';
import { LinkButton, Panel } from '../../ui';

const DOWNLOADS = 'https://github.com/prince0xdev/tickwise/releases';

export function AppSettings() {
  const state = useInstall();
  return (
    <div className="grid gap-5">
      <Panel title={t('On your phone and computer')} hint={t('Tickwise then opens in its own window, with its own icon.')}>
        <div className="min-h-12">{state && <InstallSteps state={state} />}</div>
      </Panel>
      <Panel index={1} title={t('In VS Code')} hint={t('Measures your coding and shows your day in the editor.')}>
        <Actions><LinkButton href="/device">{t('Connect VS Code')}</LinkButton></Actions>
      </Panel>
      <Panel index={2} title={t('In your browser')} hint={t('Measures your work on the sites you choose, and no others.')}>
        <Actions><LinkButton href="/device?for=browser">{t('Connect this browser')}</LinkButton></Actions>
      </Panel>
      <Panel index={3} title={t('In another editor')} hint={t('JetBrains IDEs, Neovim, and any editor with a WakaTime plugin.')}>
        <Actions><LinkButton href="/docs/editors">{t('See the editors')}</LinkButton></Actions>
      </Panel>
    </div>
  );
}

const Actions = ({ children }: { children?: ReactNode }) => (
  <>
    <div className="flex flex-wrap gap-3">{children}<LinkButton href={DOWNLOADS} target="_blank" rel="noreferrer" variant="outline">{t('Download')}</LinkButton><LinkButton href="/docs/install" variant="ghost">{t('How to install it')}</LinkButton></div>
    <p className="mt-4 text-[0.9375rem] text-muted">{t('It isn’t in the stores yet: you install the file yourself.')}</p>
  </>
);

function InstallSteps({ state }: { state: Install }) {
  if (state === 'installed') return <p className="flex flex-wrap items-center gap-3"><Tag tone="good">{t('Installed')}</Tag>{t('Look for the Tickwise icon among your apps.')}</p>;
  if (state === 'ready') return <Button size="lg" onPress={() => void install()}><Download size={18} aria-hidden="true" />{t('Install Tickwise')}</Button>;
  if (state === 'insecure') return <p className="max-w-[60ch]">{t('Your browser only installs https sites. Put your server behind an https address, then come back here.')}</p>;
  if (state === 'ios') return (
    <ol className="grid gap-3">
      <li className="flex items-center gap-3"><Share size={20} aria-hidden="true" className="shrink-0" />{t('Tap Share in the browser bar.')}</li>
      <li className="flex items-center gap-3"><SquarePlus size={20} aria-hidden="true" className="shrink-0" />{t('Choose “Add to Home Screen”.')}</li>
    </ol>
  );
  return <p className="max-w-[60ch]">{t('Open the Chrome or Edge menu and choose “Install Tickwise”. In Safari on Mac, it’s File, then “Add to Dock”.')}</p>;
}
