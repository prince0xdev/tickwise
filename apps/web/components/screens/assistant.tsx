'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Button, Drawer, Form, Input, TextField } from '@heroui/react';
import { ArrowUp, Banknote, History, MessageSquarePlus, NotebookPen, Square, Timer, Trash2 } from 'lucide-react';
import { type Conversation, type Evidence, formatDay, t, words } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { useConfirm } from '../forms';
import { Markdown } from '../markdown';
import { useSource } from '../providers';
import { attempt, Loaded } from '../ui';

interface Turn { id: number; question: string; answer: string; evidence: Evidence[]; status: 'pending' | 'done' | 'stopped' | 'error'; error?: string }
const QUESTIONS = words([{ text: 'Quel projet coûte le plus en IA ?', icon: Banknote }, { text: 'Où est passé mon temps cette semaine ?', icon: Timer }, { text: 'Prépare mon résumé du jour', icon: NotebookPen }]);

export function Assistant() {
  const { source, demo } = useSource();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState('');
  const abort = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const busy = turns.at(-1)?.status === 'pending';
  const last = turns.at(-1);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => { if (last) end.current?.scrollIntoView({ block: 'nearest' }); }, [last]);

  const history = useData('conversations', (api) => api.list<Conversation>('/assistant/conversations'));
  const [listing, setListing] = useState(false);
  const { ask: confirm, dialog } = useConfirm();
  const resume = (id: string | null) => attempt(async () => {
    abort.current?.abort();
    const found = await source.openConversation(id);
    const loaded: Turn[] = [];
    for (const message of found?.messages ?? []) {
      if (message.role === 'user') loaded.push({ id: loaded.length, question: message.content, answer: '', evidence: [], status: 'done' });
      else { const turn = loaded.at(-1); if (turn) Object.assign(turn, { answer: turn.answer + message.content, evidence: [...turn.evidence, ...message.evidence] }); }
    }
    setTurns(loaded);
    setListing(false);
  });

  const ask = async (text: string) => {
    if (!text.trim() || busy) return;
    const id = Date.now();
    const controller = new AbortController();
    abort.current = controller;
    const patch = (change: (turn: Turn) => Partial<Turn>) => setTurns((list) => list.map((turn) => (turn.id === id ? { ...turn, ...change(turn) } : turn)));
    setTurns((list) => [...list, { id, question: text.trim(), answer: '', evidence: [], status: 'pending' }]);
    setQuestion('');
    try {
      await source.ask(text.trim(), {
        onDelta: (delta) => patch((turn) => ({ answer: turn.answer + delta })),
        onEvidence: (evidence) => patch((turn) => ({ evidence: [...turn.evidence, evidence] })),
      }, controller.signal);
      patch(() => ({ status: controller.signal.aborted ? 'stopped' : 'done' }));
    } catch (cause) {
      patch(() => (controller.signal.aborted ? { status: 'stopped' } : { status: 'error', error: cause instanceof Error ? cause.message : t('Réessaie dans un instant.') }));
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-6rem)] max-w-3xl flex-col max-lg:-mb-36 lg:min-h-[calc(100dvh-9rem)]">
      {turns.length > 0 && <h1 className="sr-only">{t('Assistant')}</h1>}
      <div className="mb-6 flex justify-end gap-2">
        {turns.length > 0 && <Button variant="outline" size="sm" onPress={() => resume(null)}><MessageSquarePlus size={16} aria-hidden="true" />{t('Nouvelle conversation')}</Button>}
        <Button variant="ghost" size="sm" onPress={() => { history.reload(); setListing(true); }}><History size={16} aria-hidden="true" />{t('Historique')}</Button>
      </div>
      <Drawer>
        <Drawer.Backdrop isOpen={listing} onOpenChange={setListing}>
          <Drawer.Content placement="right"><Drawer.Dialog className="w-[min(24rem,88vw)] bg-surface p-6">
            <Drawer.CloseTrigger aria-label={t('Fermer')} />
            <Drawer.Heading className="mb-5 text-2xl">{t('Conversations')}</Drawer.Heading>
            <Loaded state={history}>{(list) => list.length ? <ul className="divide-y divide-border">{list.map((item) => (
              <li key={item.id} className="flex items-center gap-2 py-2">
                <Button variant="ghost" onPress={() => resume(item.id)} className="-ml-3 h-auto min-w-0 flex-1 flex-col items-start gap-0 whitespace-normal px-3 py-2 text-left"><span className="block font-semibold">{item.title}</span><span className="text-sm font-normal text-muted">{formatDay(item.updated_at, { day: 'numeric', month: 'long' })}</span></Button>
                <Button isIconOnly variant="ghost" size="sm" aria-label={t('Supprimer « {0} »', item.title)} onPress={() => { setListing(false); confirm({ title: t('Supprimer cette conversation ?'), text: t('Tes questions et les réponses sont effacées.'), action: t('Supprimer'), done: t('Conversation supprimée'), run: async () => { await source.request('DELETE', `/assistant/conversations/${item.id}`); await source.openConversation(null); setTurns([]); history.reload(); } }); }}><Trash2 size={17} aria-hidden="true" /></Button>
              </li>
            ))}</ul> : <p className="text-muted">{t('Tes conversations seront gardées ici.')}</p>}</Loaded>
          </Drawer.Dialog></Drawer.Content>
        </Drawer.Backdrop>
      </Drawer>
      {dialog}
      {!turns.length && (
        <div className="my-auto pb-6 sm:py-10">
          <div aria-hidden="true" className="flex h-14 w-32 items-end justify-between rounded-b-lg border-b-[12px] border-human px-3">{[20, 20, 40, 20, 30].map((height, index) => <span key={index} className={`tick rounded-t ${index === 4 ? 'w-3 bg-agent' : 'w-1.5 bg-human'}`} style={{ height, '--i': index * 6 } as React.CSSProperties} />)}</div>
          <h1 className="mt-7 text-[2rem] sm:text-[2.75rem]">{t('Demande à tes chiffres')}</h1>
          <p className="mt-3 text-lg text-muted">{t('Chaque réponse montre les chiffres qu’elle utilise.')}</p>
          <div className="mt-6 grid gap-3 sm:mt-8 sm:grid-cols-3">
            {QUESTIONS.map(({ text, icon: Icon }) => (
              <Button key={text} variant="outline" onPress={() => ask(text)} className="panel grid h-auto w-full content-between justify-start justify-items-start gap-6 whitespace-normal text-left text-base max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-4 font-semibold leading-snug transition-[translate,border-color] hover:-translate-y-0.5 hover:border-human"><Icon size={20} aria-hidden="true" />{text}</Button>
            ))}
          </div>
        </div>
      )}
      <div className="grid gap-10 pb-8" aria-live="polite" aria-busy={busy}>
        {turns.map((turn) => (
          <article key={turn.id} className="grid gap-5">
            <h2 className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-foreground px-4 py-3 text-base font-medium leading-normal tracking-normal text-white">{turn.question}</h2>
            <div className="grid gap-4">
              <div className="text-lg leading-relaxed">
                {turn.answer ? <Markdown text={turn.answer} /> : turn.status === 'pending' && <p className="text-muted">{t('Je lis tes chiffres…')}</p>}
                {turn.status === 'stopped' && <p className="mt-3 text-base text-muted">{t('Réponse arrêtée.')}</p>}
                {turn.status === 'error' && <p role="alert" className="mt-3 text-base"><strong>{t('La réponse n’est pas arrivée.')}</strong> {turn.error}</p>}
              </div>
              {turn.evidence.map((evidence, index) => <Proof key={index} evidence={evidence} />)}
            </div>
          </article>
        ))}
        <div ref={end} className="scroll-mb-48" />
      </div>
      <Form onSubmit={(event: FormEvent) => { event.preventDefault(); void ask(question); }} className="sticky bottom-0 mt-auto bg-background pb-[calc(5.25rem+max(1rem,env(safe-area-inset-bottom)))] pt-2 lg:pb-4">
        <div className="flex items-center gap-2 rounded-2xl border border-border bg-white p-2 shadow-[var(--card-shadow)] focus-within:border-foreground focus-within:ring-1 focus-within:ring-foreground">
          <TextField aria-label={t('Ta question')} value={question} onChange={setQuestion} className="bare-field min-w-0 flex-1"><Input placeholder={t('Pose ta question')} className="h-11 w-full min-w-0 border-0 bg-transparent px-3 text-base shadow-none outline-none" /></TextField>
          {busy ? <Button isIconOnly variant="outline" aria-label={t('Arrêter la réponse')} className="size-11" onPress={() => abort.current?.abort()}><Square size={16} aria-hidden="true" /></Button> : <Button isIconOnly type="submit" aria-label={t('Envoyer la question')} className="size-11" isDisabled={!question.trim()}><ArrowUp size={20} aria-hidden="true" /></Button>}
        </div>
        <p className="mt-2.5 text-center text-sm text-muted">{demo ? t('En démonstration, les réponses sont calculées sans modèle d’IA.') : <>{t('Seules ta question et tes statistiques sont envoyées au modèle. ')}<Link href="/app/reglages/assistant" className="underline underline-offset-4">{t('Choisir le modèle')}</Link></>}</p>
      </Form>
    </div>
  );
}

function Proof({ evidence }: { evidence: Evidence }) {
  const day = (date: string) => formatDay(date, { day: 'numeric', month: 'long' });
  const show = (value: unknown) => (typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value));
  return (
    <aside aria-label={t('Chiffres utilisés')} className="panel">
      <h3 className="text-base">{t('Chiffres utilisés')}</h3>
      <p className="text-sm text-muted">{t('{0}, avec ', evidence.from === evidence.to ? t('Le {0}', day(evidence.to)) : t('Du {0} au {1}', day(evidence.from), day(evidence.to)))}<span className="mono text-[0.9em]">{evidence.tool}</span></p>
      <dl className="mt-3 text-[0.9375rem]">{Object.entries(evidence.result).map(([label, value]) => <div key={label} className="flex justify-between gap-4 border-t border-border py-2.5"><dt className="min-w-0 truncate">{label}</dt><dd className="text-right font-semibold [overflow-wrap:anywhere]">{show(value)}</dd></div>)}</dl>
    </aside>
  );
}
