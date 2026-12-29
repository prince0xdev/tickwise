'use client';

import { useEffect, useRef, useState } from 'react';
import { Button, ProgressBar } from '@heroui/react';
import { Download, FileJson, FileSpreadsheet, FileUp } from 'lucide-react';
import { formatDay, type Export, type Job } from '@tickwise/core';
import { countWakatime, isSafeDownload, type WakatimeCount } from '@/lib/import';
import { useData } from '@/lib/use-data';
import { useJob } from '@/lib/use-job';
import { Choice, RowItem, Rows, Tag, useConfirm } from '../../forms';
import { useSource } from '../../providers';
import { attempt, DateInput, LinkButton, Loaded, Panel } from '../../ui';

const SCOPES = { daily: 'Le total de chaque jour', heartbeats: 'Chaque signe d’activité' } as const;
const FORMATS = { csv: 'CSV, pour un tableur', json: 'JSON, pour un programme' } as const;
const STATUS: Record<Export['status'], string> = { queued: 'En attente', running: 'En préparation', ready: 'Prêt', failed: 'Échoué', expired: 'Expiré' };
const short = (date: string) => formatDay(date, { day: 'numeric', month: 'short', year: 'numeric' });

export function DataSettings() {
  return <div className="grid gap-5"><Import /><Exports /><Erase /></div>;
}

function Import() {
  const { source, demo } = useSource();
  const picker = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [count, setCount] = useState<WakatimeCount | null>(null);
  const [problem, setProblem] = useState('');
  const [over, setOver] = useState(false);
  const { job, watch, busy } = useJob();
  const choose = async (next: File | undefined) => {
    if (!next || busy) return;
    setFile(next); setCount(null); setProblem(''); watch(null);
    try { setCount(countWakatime(await next.text())); } catch (cause) { setProblem(cause instanceof Error ? cause.message : 'Ce fichier ne se lit pas.'); }
  };
  const send = async () => {
    if (!file) return;
    const form = new FormData();
    form.set('file', file);
    await attempt(async () => watch(await source.request<Job>('POST', '/imports/wakatime', { form })));
  };
  return (
    <Panel title="Reprendre ton historique WakaTime" hint="Demande l’export « heartbeats » dans tes réglages WakaTime, puis dépose le fichier JSON ici.">
      <input ref={picker} type="file" accept=".json,application/json" className="sr-only" tabIndex={-1} aria-label="Fichier d’export WakaTime" onChange={(event) => { void choose(event.target.files?.[0]); event.target.value = ''; }} />
      <div onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(event) => { event.preventDefault(); setOver(false); void choose(event.dataTransfer.files[0]); }}
        className={`grid justify-items-center gap-3 rounded-2xl border-2 border-dashed px-5 py-10 text-center transition-colors ${over ? 'border-human bg-peach' : 'border-border'}`}>
        <FileUp size={26} aria-hidden="true" />
        <p className="font-semibold">{file ? file.name : 'Dépose ton fichier ici'}</p>
        {count && <p role="status" className="text-muted">{count.heartbeats.toLocaleString('fr-FR')} signes d’activité sur {count.days} jour{count.days > 1 ? 's' : ''}{count.first && count.last && (count.first === count.last ? `, le ${short(count.first)}` : `, du ${short(count.first)} au ${short(count.last)}`)}.</p>}
        {problem && <p role="alert" className="font-semibold text-danger">{problem}</p>}
        <div className="flex flex-wrap justify-center gap-3">
          <Button variant="outline" isDisabled={busy} onPress={() => picker.current?.click()}>{file ? 'Choisir un autre fichier' : 'Choisir un fichier'}</Button>
          {count && !job && <Button onPress={send}>Importer</Button>}
        </div>
        {job && <JobState job={job} done={demo ? 'Import terminé. En démonstration, tes chiffres ne changent pas.' : 'Import terminé. Tes anciens jours sont dans ton tableau de bord.'} />}
      </div>
      <p className="mt-4 text-sm text-muted">Le fichier est lu sur ton poste avant l’envoi. L’importer deux fois ne compte rien en double.</p>
    </Panel>
  );
}

export function JobState({ job, done }: { job: Job; done: string }) {
  if (job.status === 'succeeded') return <p role="status" className="font-semibold">{done}</p>;
  if (job.status === 'failed' || job.status === 'cancelled') return <p role="alert" className="font-semibold text-danger">{job.error ?? 'La tâche s’est arrêtée. Réessaie.'}</p>;
  return <ProgressBar aria-label="Progression" value={job.progress} className="w-full max-w-sm"><ProgressBar.Output /><ProgressBar.Track><ProgressBar.Fill /></ProgressBar.Track></ProgressBar>;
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
    <Panel index={1} title="Exporter tes données" hint="Un fichier avec toute ta dernière année. Le lien marche sept jours.">
      <form className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]" onSubmit={async (event) => { event.preventDefault(); if (await attempt(() => source.request('POST', '/exports', { body: { format, scope } }))) reload(); }}>
        <Choice label="Contenu" value={scope} options={SCOPES} onChange={setScope} /><Choice label="Format" value={format} options={FORMATS} onChange={setFormat} /><Button type="submit" isDisabled={waiting}>Préparer l’export</Button>
      </form>
      <Loaded state={state}>{(list) => list.length ? (
        <div className="mt-6 border-t border-border pt-4"><Rows>{list.map((item) => (
          <RowItem key={item.id} icon={item.format === 'csv' ? <FileSpreadsheet size={18} aria-hidden="true" /> : <FileJson size={18} aria-hidden="true" />} title={`${SCOPES[item.scope]}, ${item.format.toUpperCase()}`} detail={`Demandé le ${short(item.created_at)}${item.expires_at ? `, disponible jusqu’au ${short(item.expires_at)}` : ''}`}>
            {item.status === 'ready' && item.download_url && isSafeDownload(item.download_url)
              ? <a href={item.download_url} download={`tickwise-${item.scope === 'daily' ? 'jours' : 'activite'}.${item.format}`} rel="noreferrer" className="button button--outline inline-flex items-center gap-2 border border-border px-4"><Download size={16} aria-hidden="true" />Télécharger</a>
              : <Tag tone={item.status === 'failed' ? 'bad' : 'plain'}>{STATUS[item.status]}</Tag>}
          </RowItem>
        ))}</Rows></div>) : null}</Loaded>
    </Panel>
  );
}

function Erase() {
  const { source, demo } = useSource();
  const today = source.currentDate();
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const { ask, dialog } = useConfirm();
  const long = (date: string) => formatDay(date, { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <Panel index={2} title="Effacer une période" hint="Pour retirer un jour mesuré par erreur.">
      <div className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]">
        <DateInput label="Du" value={from} max={to} onChange={setFrom} /><DateInput label="Au" value={to} min={from} max={today} onChange={setTo} />
        <Button variant="danger-soft" isDisabled={!from || !to || from > to} onPress={() => ask({
          title: 'Effacer cette activité ?', text: `Tout ce qui a été mesuré du ${long(from)} au ${long(to)} disparaît, sans retour possible.`, action: 'Effacer', done: demo ? 'En démonstration, rien n’est effacé' : 'Activité effacée',
          run: () => source.request('DELETE', '/heartbeats', { query: { from, to } }),
        })}>Effacer</Button>
      </div>
      <p className="mt-4 text-sm text-muted">Pour tout effacer, <LinkButton href="/app/reglages/compte" variant="ghost" size="sm" className="!inline !h-auto !min-h-0 !p-0 underline underline-offset-4">supprime ton compte</LinkButton>.</p>
      {dialog}
    </Panel>
  );
}
