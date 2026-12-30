'use client';

import { formatHour, t, words } from '@tickwise/core';
import { useState } from 'react';
import { ToggleButton, ToggleButtonGroup } from '@heroui/react';
import type { ReportFrequency, ReportPreview, ReportSettings } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { Choice } from '../../forms';
import { useSource } from '../../providers';
import { attempt, LinkButton, Loaded, Panel, Toggle } from '../../ui';

const NAMES: Record<ReportFrequency, string> = words({ daily: 'Chaque jour', weekly: 'Chaque semaine', monthly: 'Chaque mois' });
const hours = () => Object.fromEntries(Array.from({ length: 24 }, (_, hour) => [String(hour), formatHour(hour)]));

export function ReportSettingsScreen() {
  const state = useData('reports', (source) => source.request<ReportSettings>('GET', '/reports/settings'));
  return <div className="grid gap-5"><Loaded state={state}>{(settings) => <Form initial={settings} />}</Loaded><Preview /></div>;
}

function Form({ initial }: { initial: ReportSettings }) {
  const { source, demo } = useSource();
  const [settings, setSettings] = useState(initial);
  const change = async (patch: Partial<ReportSettings>) => {
    const before = settings;
    setSettings({ ...settings, ...patch });
    if (!await attempt(() => source.request('PATCH', '/reports/settings', { body: patch }))) setSettings(before);
  };
  return (
    <Panel title={t('Quand l’envoyer')} hint={demo ? t('En démonstration, aucun email ne part.') : t('Rien ne part tant que tu n’actives rien.')}>
      <div className="grid items-start gap-x-12 gap-y-6 lg:grid-cols-2">
        <div className="divide-y divide-border">{(Object.keys(NAMES) as ReportFrequency[]).map((name) => <Toggle key={name} isSelected={settings[name]} onChange={(value) => change({ [name]: value })}>{NAMES[name]}</Toggle>)}</div>
        <div><Choice label={t('À quelle heure')} value={String(settings.hour)} options={hours()} onChange={(value) => change({ hour: Number(value) })} /><p className="mt-3 text-sm text-muted">{t('L’heure suit ton fuseau. Pour le recevoir dans Slack, ')}<LinkButton href="/app/reglages/integrations" variant="ghost" size="sm" className="!inline !h-auto !min-h-0 !p-0 underline underline-offset-4">{t('relie Slack')}</LinkButton>.</p></div>
      </div>
    </Panel>
  );
}

function Preview() {
  const [frequency, setFrequency] = useState<ReportFrequency>('weekly');
  const state = useData(`report-${frequency}`, (source) => source.request<ReportPreview>('POST', '/reports/preview', { body: { frequency } }));
  return (
    <Panel index={1} title={t('Aperçu')} action={
      <ToggleButtonGroup aria-label={t('Rapport à voir')} size="sm" selectionMode="single" disallowEmptySelection selectedKeys={[frequency]} onSelectionChange={(keys) => setFrequency([...keys][0] as ReportFrequency)}><ToggleButton id="daily">{t('Jour')}</ToggleButton><ToggleButton id="weekly">{t('Semaine')}</ToggleButton><ToggleButton id="monthly">{t('Mois')}</ToggleButton></ToggleButtonGroup>}>
      <Loaded state={state}>{(report) => (
        <div className="overflow-hidden rounded-2xl border border-border">
          <p className="border-b border-border bg-surface-secondary px-5 py-3 text-sm"><span className="text-muted">{t('Objet : ')}</span><strong>{report.subject}</strong></p>
          {/* No script and no access to the website: this is the content of an email. */}
          <iframe title={t('Aperçu du rapport')} sandbox="" srcDoc={report.html} className="h-[34rem] w-full bg-white" />
        </div>
      )}</Loaded>
    </Panel>
  );
}
