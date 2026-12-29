'use client';

import { t } from '@tickwise/core';
import Link from 'next/link';
import type { ComponentType } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { SETTINGS, SETTINGS_GROUPS } from '@/lib/settings-nav';
import { PageHeader } from '../../ui';
import { AccountSettings } from './account';
import { AppSettings } from './apps';
import { AssistantSettings } from './assistant';
import { DataSettings } from './data';
import { DeveloperSettings } from './developers';
import { IntegrationSettings } from './integrations';
import { KeySettings } from './keys';
import { ProfileSettingsScreen } from './profile';
import { ReportSettingsScreen } from './reports';
import { RuleSettings } from './rules';
import { PrivacySettings, TimeSettings } from './tracking';

const SCREENS: Record<string, ComponentType> = {
  'vie-privee': PrivacySettings, temps: TimeSettings, corrections: RuleSettings, compte: AccountSettings, acces: KeySettings, donnees: DataSettings,
  rapports: ReportSettingsScreen, profil: ProfileSettingsScreen, applications: AppSettings, integrations: IntegrationSettings, assistant: AssistantSettings, developpeurs: DeveloperSettings,
};

/** Sans rubrique : la liste sur mobile, la première rubrique sur ordinateur. */
export function SettingsScreen({ section }: { section?: string }) {
  const current = SETTINGS.find((item) => item.id === section) ?? SETTINGS[0]!;
  const Content = SCREENS[current.id]!;
  return (
    <div className="lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10">
      <aside className="max-lg:hidden">
        <nav aria-label={t('Rubriques des réglages')} className="sticky top-24 grid gap-5">
          {SETTINGS_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="px-3 pb-1.5 text-[0.8125rem] font-medium text-muted">{group.title}</p>
              <ul className="grid gap-0.5">
                {group.items.map(({ id, label, icon: Icon }) => (
                  <li key={id}><Link href={`/app/reglages/${id}`} aria-current={id === current.id ? 'page' : undefined} className={`flex h-10 items-center gap-3 rounded-xl px-3 text-[0.9375rem] transition-colors ${id === current.id ? 'bg-default font-bold' : 'text-foreground/80 hover:bg-default/60'}`}><Icon size={17} aria-hidden="true" />{label}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </aside>
      {!section && (
        <div className="lg:hidden">
          <PageHeader title={t('Réglages')} />
          {SETTINGS_GROUPS.map((group) => (
            <section key={group.title} className="mb-7">
              <h2 className="mb-3 text-base">{group.title}</h2>
              <ul className="panel divide-y divide-border !py-1">
                {group.items.map(({ id, label, hint, icon: Icon }) => (
                  <li key={id}><Link href={`/app/reglages/${id}`} className="flex items-center gap-4 py-4"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-default"><Icon size={19} aria-hidden="true" /></span><span className="min-w-0 flex-1"><span className="block font-semibold">{label}</span><span className="mt-0.5 block text-sm text-muted">{hint}</span></span><ChevronRight size={18} aria-hidden="true" className="shrink-0 text-muted" /></Link></li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      <div className={section ? 'min-w-0' : 'min-w-0 max-lg:hidden'}>
        <PageHeader title={current.label} back={<p className="mb-3 lg:hidden"><Link href="/app/reglages" className="inline-flex items-center gap-1.5 text-[0.9375rem] font-semibold text-muted"><ArrowLeft size={16} aria-hidden="true" />{t('Réglages')}</Link></p>}>{current.hint}</PageHeader>
        <Content />
      </div>
    </div>
  );
}
