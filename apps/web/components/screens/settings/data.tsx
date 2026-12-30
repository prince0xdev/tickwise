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

const SCOPES = words({ daily: 'The total for each day', heartbeats: 'Every activity signal' } as const);
const FORMATS = words({ csv: 'CSV, for a spreadsheet', json: 'JSON, for a program' } as const);
const STATUS: Record<Export['status'], string> = words({ queued: 'Pending', running: 'In progress', ready: 'Ready', failed: 'Failed', expired: 'Expired' });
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
    try { setCount(countWakatime(await next.text())); } catch (cause) { setProblem(cause instanceof Error ? cause.message : t('This file can’t be read.')); }
  };
  const send = async () => {
    if (!file) return;
    const form = new FormData();
    form.set('file', file);
    await attempt(async () => watch(await source.request<Job>('POST', '/imports/wakatime', { form })));
  };
  return (
    <Panel title={t('Bring in your WakaTime history')} hint={t('Ask for the “heartbeats” export in your WakaTime settings, then drop the JSON file here.')}>
      <DropZone aria-label={t('WakaTime export file')} getDropOperation={(types) => (types.has('application/json') ? 'copy' : 'cancel')} onDrop={async ({ items }) => { const item = items.find((entry) => entry.kind === 'file'); if (item) void choose(await item.getFile()); }}
        className="grid justify-items-center gap-3 rounded-2xl border-2 border-dashed border-border px-5 py-10 text-center transition-colors data-[drop-target]:border-human data-[drop-target]:bg-peach">
        <FileUp size={26} aria-hidden="true" />
        <p className="font-semibold">{file ? file.name : t('Drop your file here')}</p>
        {count && <p role="status" className="text-muted">{t('{0} activity signals over {1} day{2}{3}.', count.heartbeats.toLocaleString(localeTag()), count.days, count.days > 1 ? 's' : '', count.first && count.last && (count.first === count.last ? t(', on {0}', short(count.first)) : t(', from {0} to {1}', short(count.first), short(count.last))))}</p>}
        {problem && <p role="alert" className="font-semibold text-danger">{problem}</p>}
        <div className="flex flex-wrap justify-center gap-3">
          <FileTrigger acceptedFileTypes={['application/json', '.json']} onSelect={(files) => void choose(files?.[0])}><Button variant="outline" isDisabled={busy}>{file ? t('Choose another file') : t('Choose a file')}</Button></FileTrigger>
          {count && !job && <Button onPress={send}>{t('Import')}</Button>}
        </div>
        {job && <JobState job={job} done={demo ? t('Import finished. In the demo, your numbers don’t change.') : t('Import finished. Your past days are on your dashboard.')} />}
      </DropZone>
      <p className="mt-4 text-sm text-muted">{t('The file is read on your computer before it’s sent. Importing it twice never counts anything twice.')}</p>
    </Panel>
  );
}

export function JobState({ job, done }: { job: Job; done: string }) {
  if (job.status === 'succeeded') return <p role="status" className="font-semibold">{done}</p>;
  if (job.status === 'failed' || job.status === 'cancelled') return <p role="alert" className="font-semibold text-danger">{job.error ?? t('The task stopped. Try again.')}</p>;
  return <ProgressBar aria-label={t('Progress')} value={job.progress} className="w-full max-w-sm"><ProgressBar.Output /><ProgressBar.Track><ProgressBar.Fill /></ProgressBar.Track></ProgressBar>;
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
    <Panel index={1} title={t('Export your data')} hint={t('A file with your whole last year. The link works for seven days.')}>
      <Form className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]" onSubmit={async (event) => { event.preventDefault(); if (await attempt(() => source.request('POST', '/exports', { body: { format, scope } }))) reload(); }}>
        <Choice label={t('Contents')} value={scope} options={SCOPES} onChange={setScope} /><Choice label={t('Format')} value={format} options={FORMATS} onChange={setFormat} /><Button type="submit" isDisabled={waiting}>{t('Prepare the export')}</Button>
      </Form>
      <Loaded state={state}>{(list) => list.length ? (
        <div className="mt-6 border-t border-border pt-4"><Rows>{list.map((item) => (
          <RowItem key={item.id} icon={item.format === 'csv' ? <FileSpreadsheet size={18} aria-hidden="true" /> : <FileJson size={18} aria-hidden="true" />} title={`${SCOPES[item.scope]}, ${item.format.toUpperCase()}`} detail={t('Requested on {0}{1}', short(item.created_at), item.expires_at ? t(', available until {0}', short(item.expires_at)) : '')}>
            {item.status === 'ready' && item.download_url && isSafeDownload(item.download_url)
              ? <a href={item.download_url} download={`tickwise-${item.scope === 'daily' ? 'jours' : 'activite'}.${item.format}`} rel="noreferrer" className="button button--outline inline-flex items-center gap-2 border border-border px-4"><Download size={16} aria-hidden="true" />{t('Download')}</a>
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
    <Panel index={2} title={t('Erase a period')} hint={t('To remove a day measured by mistake.')}>
      <div className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]">
        <DateInput label={t('First day')} value={from} max={to} onChange={setFrom} /><DateInput label={t('Last day')} value={to} min={from} max={today} onChange={setTo} />
        <Button variant="danger-soft" isDisabled={!from || !to || from > to} onPress={() => ask({
          title: t('Erase this activity?'), text: t('Everything measured from {0} to {1} will be gone, with no way back.', long(from), long(to)), action: t('Erase'), done: demo ? t('In the demo, nothing is erased') : t('Activity erased'),
          run: () => source.request('DELETE', '/heartbeats', { query: { from, to } }),
        })}>{t('Erase')}</Button>
      </div>
      <p className="mt-4 text-sm text-muted">{t('To erase everything, ')}<LinkButton href="/app/settings/account" variant="ghost" size="sm" className="!inline !h-auto !min-h-0 !p-0 underline underline-offset-4">{t('delete your account')}</LinkButton>.</p>
      {dialog}
    </Panel>
  );
}
