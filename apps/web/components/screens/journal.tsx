'use client';

import { useState, type CSSProperties } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Button, Skeleton } from '@heroui/react';
import { CalendarPlus, ChevronLeft, ChevronRight, NotebookPen, Trash2 } from 'lucide-react';
import { addDays, CATEGORY_NAMES, formatClock, formatDay, formatDuration, type DailySummary, type ExternalDuration, type TimeSpan } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { placeOnDay, zonedTime } from '@/lib/view';
import { CopyButton, Field, FormDialog, RowItem, Rows, Tag, useConfirm } from '../forms';
import { Markdown } from '../markdown';
import { useSource } from '../providers';
import { useTimeZone } from '../shell';
import { attempt, DateInput, Empty, KeyFigures, Loaded, Mark, PageHeader, Panel } from '../ui';

const LANES = [['human', 'Toi', 'bg-human'], ['agent', 'Agents', 'bg-agent'], ['external', 'Réunions', 'meeting']] as const;
const total = (spans: readonly TimeSpan[], source: TimeSpan['source']) => spans.filter((span) => span.source === source).reduce((sum, span) => sum + span.seconds, 0);

export function Journal() {
  const { source } = useSource();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const today = source.currentDate();
  const raw = params.get('jour') ?? '';
  const day = /^\d{4}-\d{2}-\d{2}$/.test(raw) && !Number.isNaN(Date.parse(raw)) && raw <= today ? raw : today;
  const go = (next: string) => router.replace(`${pathname}?jour=${next}`, { scroll: false });
  const [adding, setAdding] = useState(false);
  const state = useData(`journal-${day}`, async (api) => {
    const [spans, meetings] = await Promise.all([api.list<TimeSpan>('/stats/durations', { from: day, to: day }), api.list<ExternalDuration>('/external-durations', { from: day, to: day })]);
    return { day, spans, meetings };
  });

  return (
    <>
      <PageHeader title={<span className="inline-block first-letter:uppercase">{day === today ? 'Journal du jour' : formatDay(day)}</span>} action={
        <div className="flex w-full items-end gap-2 sm:w-auto">
          <Button isIconOnly variant="outline" className="size-11 shrink-0" aria-label="Jour précédent" onPress={() => go(addDays(day, -1))}><ChevronLeft size={20} aria-hidden="true" /></Button>
          <div className="flex-1 [&_label]:gap-0"><DateInput label="" value={day} max={today} onChange={(value) => value && go(value)} /></div>
          <Button isIconOnly variant="outline" className="size-11 shrink-0" aria-label="Jour suivant" isDisabled={day >= today} onPress={() => go(addDays(day, 1))}><ChevronRight size={20} aria-hidden="true" /></Button>
        </div>}>{day === today ? formatDay(day) : 'Tes blocs de travail, du matin au soir'}</PageHeader>
      <Loaded state={state}>
        {({ spans, meetings, ...shown }) => (
          <div key={shown.day} className="grid gap-5">
            {spans.length > 0 && <div className="grid gap-5 sm:grid-cols-3"><KeyFigures hero="human" items={[
              { label: 'Ton temps de code', icon: <Mark who="human" />, value: formatDuration(total(spans, 'human')), note: 'les réunions sont comptées à part' },
              { label: 'Temps des agents', icon: <Mark who="agent" />, value: formatDuration(total(spans, 'agent')), note: 'leur temps actif, sans les attentes' },
              { label: 'Réunions', value: formatDuration(total(spans, 'external')), note: meetings.length ? `${meetings.length} dans la journée` : 'aucune ce jour-là' },
            ]} /></div>}
            <Panel index={1} title="Déroulé" action={<Button variant="outline" size="sm" onPress={() => setAdding(true)}><CalendarPlus size={16} aria-hidden="true" />Ajouter une réunion</Button>}>
              {spans.length ? <Day spans={spans} /> : <Empty title="Rien ce jour-là.">Aucun code, aucun agent et aucune réunion. Change de jour, ou ajoute une réunion.</Empty>}
            </Panel>
            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_26rem]">
              {spans.length > 0 && <Panel index={2} title="Blocs de travail"><Blocks spans={spans.filter((span) => span.source !== 'external')} /></Panel>}
              <div className="grid gap-5">
                <Summary day={shown.day} />
                <Meetings list={meetings} onChanged={state.reload} />
              </div>
            </div>
          </div>
        )}
      </Loaded>
      <AddMeeting open={adding} day={day} onClose={() => setAdding(false)} onDone={state.reload} />
    </>
  );
}

/** Trois pistes sur la même règle : toi, tes agents, tes réunions. */
function Day({ spans }: { spans: TimeSpan[] }) {
  const zone = useTimeZone();
  const hour = 3_600_000;
  const start = Math.floor(Math.min(...spans.map((span) => Date.parse(span.start))) / hour) * hour;
  const end = Math.max(start + 6 * hour, Math.ceil(Math.max(...spans.map((span) => Date.parse(span.end))) / hour) * hour);
  const hours = Array.from({ length: Math.round((end - start) / hour) + 1 }, (_, index) => start + index * hour);
  const step = Math.ceil(hours.length / 7);
  return (
    <div>
      {LANES.map(([source, label, look]) => {
        const lane = spans.filter((span) => span.source === source);
        return (
          <div key={source} className="grid items-center gap-x-6 gap-y-1.5 py-2 sm:grid-cols-[6rem_1fr]">
            <p className="text-[0.9375rem] font-semibold">{label}</p>
            <div className={`relative rounded-lg bg-default ${source === 'human' ? 'h-14' : 'h-8'}`} role="img" aria-label={lane.length ? `${label} : ${lane.map((span) => `${formatClock(span.start, zone)} à ${formatClock(span.end, zone)}`).join(', ')}` : `${label} : rien`}>
              {lane.map((span, index) => { const { left, width } = placeOnDay(span.start, span.end, start, end); return <span key={index} title={`${span.project ?? 'Sans projet'}, ${formatClock(span.start, zone)} à ${formatClock(span.end, zone)}`} className={`tape absolute inset-y-0 rounded-md border-x border-surface ${look}`} style={{ left: `${left}%`, width: `${width}%`, '--i': index } as CSSProperties} />; })}
            </div>
          </div>
        );
      })}
      <div aria-hidden="true" className="mt-2 sm:pl-[7.5rem]"><div className="relative h-9 rounded-b-lg border-t-[10px] border-human">
        {hours.map((time, index) => <span key={time} className="absolute -top-2.5 w-px bg-foreground" style={{ left: `${(index / (hours.length - 1)) * 100}%`, height: index % step ? 6 : 10 }} />)}
        {hours.map((time, index) => index % step === 0 && index < hours.length - 1 && <span key={time} className="absolute top-1 whitespace-nowrap text-sm text-muted" style={{ left: `${(index / (hours.length - 1)) * 100}%` }}>{formatClock(new Date(time).toISOString(), zone).split('\u00a0h')[0]}&nbsp;h</span>)}
      </div></div>
    </div>
  );
}

function Blocks({ spans }: { spans: TimeSpan[] }) {
  const zone = useTimeZone();
  const [all, setAll] = useState(false);
  // Sous une minute, un bloc reste visible dans le déroulé mais encombre la liste.
  const long = spans.filter((span) => span.seconds >= 60);
  return (
    <>
    <ol className="divide-y divide-border">
      {long.slice(0, all ? undefined : 8).map((span, index) => (
        <li key={index} className="flex items-center gap-4 py-3.5 first:pt-0 last:pb-0">
          <span className="grid w-2.5 shrink-0 place-items-center"><Mark who={span.source === 'agent' ? 'agent' : 'human'} /></span>
          <div className="min-w-0 flex-1"><p className="font-semibold [overflow-wrap:anywhere]">{span.project ?? 'Projet masqué'}</p><p className="text-sm text-muted">{formatClock(span.start, zone)} à {formatClock(span.end, zone)}, {CATEGORY_NAMES[span.category].toLowerCase()}</p></div>
          <strong className="whitespace-nowrap">{formatDuration(span.seconds)}</strong>
        </li>
      ))}
    </ol>
    {long.length > 8 && !all && <Button variant="ghost" size="sm" className="mt-4" onPress={() => setAll(true)}>Voir les {long.length} blocs</Button>}
    </>
  );
}

function Summary({ day }: { day: string }) {
  const { source, demo } = useSource();
  const [result, setResult] = useState<DailySummary | null>(null);
  const [busy, setBusy] = useState(false);
  const write = async () => {
    setBusy(true);
    await attempt(async () => setResult(await source.request<DailySummary>('POST', '/assistant/daily-summary', { body: { date: day, locale: 'fr' } })));
    setBusy(false);
  };
  return (
    <Panel index={3} title="Résumé de la journée" hint="Un brouillon pour ton point d’équipe, avec tes vrais chiffres." action={result && <CopyButton text={result.markdown} label="Copier le résumé" />}>
      {busy ? <Skeleton className="h-32 rounded-xl" /> : result ? (
        <div role="status"><Markdown text={result.markdown} /><p className="mt-4 border-t border-border pt-3 text-sm text-muted">Chiffres du {formatDay(result.date, { day: 'numeric', month: 'long' })}{demo ? ', sans modèle d’IA' : ''}. Relis avant d’envoyer.</p></div>
      ) : <Button onPress={write}><NotebookPen size={17} aria-hidden="true" />Rédiger le résumé</Button>}
    </Panel>
  );
}

const SOURCES: Record<string, string> = { manual: 'ajoutée à la main', google_calendar: 'Google Agenda', microsoft_calendar: 'Outlook' };
function Meetings({ list, onChanged }: { list: ExternalDuration[]; onChanged: () => void }) {
  const { source } = useSource();
  const zone = useTimeZone();
  const { ask, dialog } = useConfirm();
  if (!list.length) return null;
  return (
    <Panel index={4} title="Réunions">
      <Rows>{list.map((item) => (
        <RowItem key={item.id} title={item.title ?? 'Réunion'} detail={<>{formatClock(item.start, zone)} à {formatClock(item.end, zone)}, {SOURCES[item.source] ?? item.source}</>}>
          {item.project && <Tag>{item.project}</Tag>}
          <Button isIconOnly variant="ghost" size="sm" aria-label={`Supprimer ${item.title ?? 'la réunion'}`} onPress={() => ask({ title: 'Supprimer cette réunion ?', text: 'Elle disparaît de ton journal. Ton temps de code ne change pas.', action: 'Supprimer', done: 'Réunion supprimée', run: async () => { await source.request('DELETE', `/external-durations/${item.id}`); onChanged(); } })}><Trash2 size={17} aria-hidden="true" /></Button>
        </RowItem>
      ))}</Rows>
      {dialog}
    </Panel>
  );
}

function AddMeeting({ open, day, onClose, onDone }: { open: boolean; day: string; onClose: () => void; onDone: () => void }) {
  const { source } = useSource();
  const zone = useTimeZone();
  const [title, setTitle] = useState('');
  const [project, setProject] = useState('');
  const [from, setFrom] = useState('10:00');
  const [to, setTo] = useState('10:30');
  const ready = title.trim() !== '' && from !== '' && to > from;
  const submit = async () => {
    const result = await source.request<{ accepted: number }>('POST', '/external-durations/batch', { body: { durations: [{ external_id: crypto.randomUUID(), source: 'manual', category: 'meeting', title: title.trim(), project: project.trim() || null, start: zonedTime(day, from, zone), end: zonedTime(day, to, zone) }] } });
    if (!result.accepted) throw new Error('Cette réunion n’a pas été acceptée. Vérifie les heures.');
    setTitle(''); setProject('');
    onDone();
  };
  const clock = 'grid gap-1.5 text-[0.9375rem] font-medium text-foreground';
  return (
    <FormDialog open={open} onClose={onClose} title="Ajouter une réunion" submit="Ajouter" done="Réunion ajoutée" ready={ready} onSubmit={submit}>
      <p className="text-muted">{formatDay(day)}. Une réunion ne gonfle jamais ton temps de code.</p>
      <Field label="Nom" value={title} onChange={setTitle} required autoFocus placeholder="Point d’équipe" />
      <div className="grid grid-cols-2 gap-4">
        <label className={clock}>Début<input type="time" required value={from} onChange={(event) => setFrom(event.target.value)} className="input w-full" /></label>
        <label className={clock}>Fin<input type="time" required value={to} onChange={(event) => setTo(event.target.value)} className="input w-full" /></label>
      </div>
      {to <= from && <p className="text-sm font-semibold text-danger">La fin doit venir après le début.</p>}
      <Field label="Projet, si tu veux" value={project} onChange={setProject} />
    </FormDialog>
  );
}
