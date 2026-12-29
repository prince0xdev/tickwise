'use client';

import { useState, type CSSProperties } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Button, Skeleton } from '@heroui/react';
import { CalendarPlus, ChevronLeft, ChevronRight, NotebookPen, Trash2 } from 'lucide-react';
import { addDays, CATEGORY_NAMES, type DailySummary, type ExternalDuration, formatClock, formatDay, formatDuration, formatHour, t, type TimeSpan, words } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { placeOnDay, zonedTime } from '@/lib/view';
import { DateInput, TimeInput } from '../dates';
import { CopyButton, Field, FormDialog, RowItem, Rows, Tag, useConfirm } from '../forms';
import { Markdown } from '../markdown';
import { useSource } from '../providers';
import { useTimeZone } from '../shell';
import { attempt, Empty, KeyFigures, Loaded, Mark, PageHeader, Panel } from '../ui';

const LANES = words([['human', 'Toi', 'bg-human'], ['agent', 'Agents', 'bg-agent'], ['external', 'Réunions', 'meeting']] as const);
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
      <PageHeader title={<span className="inline-block first-letter:uppercase">{day === today ? t('Journal du jour') : formatDay(day)}</span>} action={
        <div className="flex w-full items-end gap-2 sm:w-auto">
          <Button isIconOnly variant="outline" className="size-11 shrink-0" aria-label={t('Jour précédent')} onPress={() => go(addDays(day, -1))}><ChevronLeft size={20} aria-hidden="true" /></Button>
          <div className="flex-1 sm:w-44"><DateInput value={day} max={today} onChange={(value) => value && go(value)} /></div>
          <Button isIconOnly variant="outline" className="size-11 shrink-0" aria-label={t('Jour suivant')} isDisabled={day >= today} onPress={() => go(addDays(day, 1))}><ChevronRight size={20} aria-hidden="true" /></Button>
        </div>}>{day === today ? formatDay(day) : t('Tes blocs de travail, du matin au soir')}</PageHeader>
      <Loaded state={state}>
        {({ spans, meetings, ...shown }) => (
          <div key={shown.day} className="grid gap-5">
            {spans.length > 0 && <div className="grid gap-5 sm:grid-cols-3"><KeyFigures hero="human" items={[
              { label: t('Ton temps de code'), icon: <Mark who="human" />, value: formatDuration(total(spans, 'human')), note: t('les réunions sont comptées à part') },
              { label: t('Temps des agents'), icon: <Mark who="agent" />, value: formatDuration(total(spans, 'agent')), note: t('leur temps actif, sans les attentes') },
              { label: t('Réunions'), value: formatDuration(total(spans, 'external')), note: meetings.length ? t('{0} dans la journée', meetings.length) : t('aucune ce jour-là') },
            ]} /></div>}
            <Panel index={1} title={t('Déroulé')} action={<Button variant="outline" size="sm" onPress={() => setAdding(true)}><CalendarPlus size={16} aria-hidden="true" />{t('Ajouter une réunion')}</Button>}>
              {spans.length ? <Day spans={spans} /> : <Empty title={t('Rien ce jour-là.')}>{t('Aucun code, aucun agent et aucune réunion. Change de jour, ou ajoute une réunion.')}</Empty>}
            </Panel>
            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_26rem]">
              {spans.length > 0 && <Panel index={2} title={t('Blocs de travail')}><Blocks spans={spans.filter((span) => span.source !== 'external')} /></Panel>}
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
            <div className={`relative rounded-lg bg-default ${source === 'human' ? 'h-14' : 'h-8'}`} role="img" aria-label={lane.length ? t('{0} : {1}', label, lane.map((span) => t('{0} à {1}', formatClock(span.start, zone), formatClock(span.end, zone))).join(', ')) : t('{0} : rien', label)}>
              {lane.map((span, index) => { const { left, width } = placeOnDay(span.start, span.end, start, end); return <span key={index} title={`${span.project ?? t('Sans projet')}, ${t('{0} à {1}', formatClock(span.start, zone), formatClock(span.end, zone))}`} className={`tape absolute inset-y-0 rounded-md border-x border-surface ${look}`} style={{ left: `${left}%`, width: `${width}%`, '--i': index } as CSSProperties} />; })}
            </div>
          </div>
        );
      })}
      <div aria-hidden="true" className="mt-2 sm:pl-[7.5rem]"><div className="relative h-9 rounded-b-lg border-t-[10px] border-human">
        {hours.map((time, index) => <span key={time} className="absolute -top-2.5 w-px bg-foreground" style={{ left: `${(index / (hours.length - 1)) * 100}%`, height: index % step ? 6 : 10 }} />)}
        {hours.map((time, index) => index % step === 0 && index < hours.length - 1 && <span key={time} className="absolute top-1 whitespace-nowrap text-sm text-muted" style={{ left: `${(index / (hours.length - 1)) * 100}%` }}>{formatHour(Number(formatClock(new Date(time).toISOString(), zone).split(/\D+/)[0]))}</span>)}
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
          <div className="min-w-0 flex-1"><p className="font-semibold [overflow-wrap:anywhere]">{span.project ?? t('Projet masqué')}</p><p className="text-sm text-muted">{t('{0} à {1}', formatClock(span.start, zone), formatClock(span.end, zone))}, {CATEGORY_NAMES[span.category].toLowerCase()}</p></div>
          <strong className="whitespace-nowrap">{formatDuration(span.seconds)}</strong>
        </li>
      ))}
    </ol>
    {long.length > 8 && !all && <Button variant="ghost" size="sm" className="mt-4" onPress={() => setAll(true)}>{t('Voir les {0} blocs', long.length)}</Button>}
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
    <Panel index={3} title={t('Résumé de la journée')} hint={t('Un brouillon pour ton point d’équipe, avec tes vrais chiffres.')} action={result && <CopyButton text={result.markdown} label={t('Copier le résumé')} />}>
      {busy ? <Skeleton className="h-32 rounded-xl" /> : result ? (
        <div role="status"><Markdown text={result.markdown} /><p className="mt-4 border-t border-border pt-3 text-sm text-muted">{t('Chiffres du {0}{1}. Relis avant d’envoyer.', formatDay(result.date, { day: 'numeric', month: 'long' }), demo ? t(', sans modèle d’IA') : '')}</p></div>
      ) : <Button onPress={write}><NotebookPen size={17} aria-hidden="true" />{t('Rédiger le résumé')}</Button>}
    </Panel>
  );
}

const SOURCES: Record<string, string> = words({ manual: 'ajoutée à la main', google_calendar: 'Google Agenda', microsoft_calendar: 'Outlook' });
function Meetings({ list, onChanged }: { list: ExternalDuration[]; onChanged: () => void }) {
  const { source } = useSource();
  const zone = useTimeZone();
  const { ask, dialog } = useConfirm();
  if (!list.length) return null;
  return (
    <Panel index={4} title={t('Réunions')}>
      <Rows>{list.map((item) => (
        <RowItem key={item.id} title={item.title ?? t('Réunion')} detail={<>{t('{0} à {1}', formatClock(item.start, zone), formatClock(item.end, zone))}, {SOURCES[item.source] ?? item.source}</>}>
          {item.project && <Tag>{item.project}</Tag>}
          <Button isIconOnly variant="ghost" size="sm" aria-label={t('Supprimer {0}', item.title ?? t('la réunion'))} onPress={() => ask({ title: t('Supprimer cette réunion ?'), text: t('Elle disparaît de ton journal. Ton temps de code ne change pas.'), action: t('Supprimer'), done: t('Réunion supprimée'), run: async () => { await source.request('DELETE', `/external-durations/${item.id}`); onChanged(); } })}><Trash2 size={17} aria-hidden="true" /></Button>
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
    if (!result.accepted) throw new Error(t('Cette réunion n’a pas été acceptée. Vérifie les heures.'));
    setTitle(''); setProject('');
    onDone();
  };
  return (
    <FormDialog open={open} onClose={onClose} title={t('Ajouter une réunion')} submit={t('Ajouter')} done={t('Réunion ajoutée')} ready={ready} onSubmit={submit}>
      <p className="text-muted">{t('{0}. Une réunion ne gonfle jamais ton temps de code.', formatDay(day))}</p>
      <Field label={t('Nom')} value={title} onChange={setTitle} required autoFocus placeholder={t('Point d’équipe')} />
      <div className="grid grid-cols-2 gap-4">
        <TimeInput label={t('Début')} value={from} onChange={setFrom} />
        <TimeInput label={t('Fin')} value={to} onChange={setTo} />
      </div>
      {from !== '' && to !== '' && to <= from && <p className="text-sm font-semibold text-danger">{t('La fin doit venir après le début.')}</p>}
      <Field label={t('Projet, si tu veux')} value={project} onChange={setProject} />
    </FormDialog>
  );
}
