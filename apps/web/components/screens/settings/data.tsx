'use client';

import { useEffect, useState } from 'react';
import { Button, Form, ProgressBar } from '@heroui/react';
import { DropZone, FileTrigger } from 'react-aria-components';
import { Download, FileJson, FileSpreadsheet, FileUp } from 'lucide-react';
import { localeTag, type Export, formatDay, type Job, t, words } from '@tickwise/core';
import { countWakatime, isSafeDownload, type WakatimeCount } from '@/lib/import';
import { useData } from '@/lib/use-data';
import { useJob } from '@/lib/use-job';
import { DateInput } from '../../dates';
import { Choice, RowItem, Rows, Tag, useConfirm } from '../../forms';
import { useSource, useToday } from '../../providers';
import { attempt, LinkButton, Loaded, Panel } from '../../ui';

const SCOPES = words({ daily: 'Le total de chaque jour', heartbeats: 'Chaque signe d’activité' } as const);
const FORMATS = words({ csv: 'CSV, pour un tableur', json: 'JSON, pour un programme' } as const);
const STATUS: Record<Export['status'], string> = words({ queued: 'En attente', running: 'En préparation', ready: 'Prêt', failed: 'Échoué', expired: 'Expiré' });
const short = (date: string) => formatDay(date, { day: 'numeric', month: 'short', year: 'numeric' });

export function DataSettings() {
  return <div className="grid gap-5"><Import /><Exports /><Erase /></div>;
}

function Import() {
  const { source, demo } = useSource();
  const [file, setFile] = useState<File | null>(null);
  const [count, setCount] = useState<WakatimeCount | null>(null);
  const [problem, setProblem] = useState('');
  const { job, watch, busy } = useJob();
  const choose = async (next: File | undefined) => {
    if (!next || busy) return;
    setFile(next); setCount(null); setProblem(''); watch(null);
    try { setCount(countWakatime(await next.text())); } catch (cause) { setProblem(cause instanceof Error ? cause.message : t('Ce fichier ne se lit pas.')); }
  };
  const send = async () => {
    if (!file) return;
    const form = new FormData();
    form.set('file', file);
    await attempt(async () => watch(await source.request<Job>('POST', '/imports/wakatime', { form })));
  };
  return (
    <Panel title={t('Reprendre ton historique WakaTime')} hint={t('Demande l’export « heartbeats » dans tes réglages WakaTime, puis dépose le fichier JSON ici.')}>
      <DropZone aria-label={t('Fichier d’export WakaTime')} getDropOperation={(types) => (types.has('application/json') ? 'copy' : 'cancel')} onDrop={async ({ items }) => { const item = items.find((entry) => entry.kind === 'file'); if (item) void choose(await item.getFile()); }}
        className="grid justify-items-center gap-3 rounded-2xl border-2 border-dashed border-border px-5 py-10 text-center transition-colors data-[drop-target]:border-human data-[drop-target]:bg-peach">
        <FileUp size={26} aria-hidden="true" />
        <p className="font-semibold">{file ? file.name : t('Dépose ton fichier ici')}</p>
        {count && <p role="status" className="text-muted">{t('{0} signes d’activité sur {1} jour{2}{3}.', count.heartbeats.toLocaleString(localeTag()), count.days, count.days > 1 ? 's' : '', count.first && count.last && (count.first === count.last ? t(', le {0}', short(count.first)) : t(', du {0} au {1}', short(count.first), short(count.last))))}</p>}
        {problem && <p role="alert" className="font-semibold text-danger">{problem}</p>}
        <div className="flex flex-wrap justify-center gap-3">
          <FileTrigger acceptedFileTypes={['application/json', '.json']} onSelect={(files) => void choose(files?.[0])}><Button variant="outline" isDisabled={busy}>{file ? t('Choisir un autre fichier') : t('Choisir un fichier')}</Button></FileTrigger>
          {count && !job && <Button onPress={send}>{t('Importer')}</Button>}
        </div>
        {job && <JobState job={job} done={demo ? t('Import terminé. En démonstration, tes chiffres ne changent pas.') : t('Import terminé. Tes anciens jours sont dans ton tableau de bord.')} />}
      </DropZone>
      <p className="mt-4 text-sm text-muted">{t('Le fichier est lu sur ton poste avant l’envoi. L’importer deux fois ne compte rien en double.')}</p>
    </Panel>
  );
}

export function JobState({ job, done }: { job: Job; done: string }) {
  if (job.status === 'succeeded') return <p role="status" className="font-semibold">{done}</p>;
  if (job.status === 'failed' || job.status === 'cancelled') return <p role="alert" className="font-semibold text-danger">{job.error ?? t('La tâche s’est arrêtée. Réessaie.')}</p>;
  return <ProgressBar aria-label={t('Progression')} value={job.progress} className="w-full max-w-sm"><ProgressBar.Output /><ProgressBar.Track><ProgressBar.Fill /></ProgressBar.Track></ProgressBar>;
}

function Exports() {
  const { source } = useSource();
  const [format, setFormat] = useState<Export['format']>('csv');
  const [scope, setScope] = useState<Export['scope']>('daily');
  const state = useData('exports', (api) => api.list<Export>('/exports'));
  const waiting = state.data?.some((item) => item.status === 'running' || item.status === 'queued') ?? false;
  const { reload } = state;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(reload, 1500);
    return () => clearInterval(timer);
  }, [waiting, reload]);
  return (
    <Panel index={1} title={t('Exporter tes données')} hint={t('Un fichier avec toute ta dernière année. Le lien marche sept jours.')}>
      <Form className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]" onSubmit={async (event) => { event.preventDefault(); if (await attempt(() => source.request('POST', '/exports', { body: { format, scope } }))) reload(); }}>
        <Choice label={t('Contenu')} value={scope} options={SCOPES} onChange={setScope} /><Choice label={t('Format')} value={format} options={FORMATS} onChange={setFormat} /><Button type="submit" isDisabled={waiting}>{t('Préparer l’export')}</Button>
      </Form>
      <Loaded state={state}>{(list) => list.length ? (
        <div className="mt-6 border-t border-border pt-4"><Rows>{list.map((item) => (
          <RowItem key={item.id} icon={item.format === 'csv' ? <FileSpreadsheet size={18} aria-hidden="true" /> : <FileJson size={18} aria-hidden="true" />} title={`${SCOPES[item.scope]}, ${item.format.toUpperCase()}`} detail={t('Demandé le {0}{1}', short(item.created_at), item.expires_at ? t(', disponible jusqu’au {0}', short(item.expires_at)) : '')}>
            {item.status === 'ready' && item.download_url && isSafeDownload(item.download_url)
              ? <a href={item.download_url} download={`tickwise-${item.scope === 'daily' ? 'jours' : 'activite'}.${item.format}`} rel="noreferrer" className="button button--outline inline-flex items-center gap-2 border border-border px-4"><Download size={16} aria-hidden="true" />{t('Télécharger')}</a>
              : <Tag tone={item.status === 'failed' ? 'bad' : 'plain'}>{STATUS[item.status]}</Tag>}
          </RowItem>
        ))}</Rows></div>) : null}</Loaded>
    </Panel>
  );
}

function Erase() {
  const { source, demo } = useSource();
  const today = useToday();
  // Until a date is chosen, both follow today, which can change just after the first display.
  const [chosenFrom, setFrom] = useState<string | null>(null);
  const [chosenTo, setTo] = useState<string | null>(null);
  const from = chosenFrom ?? today, to = chosenTo ?? today;
  const { ask, dialog } = useConfirm();
  const long = (date: string) => formatDay(date, { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <Panel index={2} title={t('Effacer une période')} hint={t('Pour retirer un jour mesuré par erreur.')}>
      <div className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]">
        <DateInput label={t('Du')} value={from} max={to} onChange={setFrom} /><DateInput label={t('Au')} value={to} min={from} max={today} onChange={setTo} />
        <Button variant="danger-soft" isDisabled={!from || !to || from > to} onPress={() => ask({
          title: t('Effacer cette activité ?'), text: t('Tout ce qui a été mesuré du {0} au {1} disparaît, sans retour possible.', long(from), long(to)), action: t('Effacer'), done: demo ? t('En démonstration, rien n’est effacé') : t('Activité effacée'),
          run: () => source.request('DELETE', '/heartbeats', { query: { from, to } }),
        })}>{t('Effacer')}</Button>
      </div>
      <p className="mt-4 text-sm text-muted">{t('Pour tout effacer, ')}<LinkButton href="/app/reglages/compte" variant="ghost" size="sm" className="!inline !h-auto !min-h-0 !p-0 underline underline-offset-4">{t('supprime ton compte')}</LinkButton>.</p>
      {dialog}
    </Panel>
  );
}
