'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button, Input, TextField } from '@heroui/react';
import { ArrowUp, Banknote, NotebookPen, Square, Timer } from 'lucide-react';
import { formatDay, type Evidence } from '@tickwise/core';
import { useSource } from '../providers';

interface Turn { id: number; question: string; answer: string; evidence: Evidence[]; status: 'pending' | 'done' | 'stopped' | 'error'; error?: string }
const QUESTIONS = [{ text: 'Quel projet coûte le plus en IA ?', icon: Banknote }, { text: 'Où est passé mon temps cette semaine ?', icon: Timer }, { text: 'Prépare mon résumé du jour', icon: NotebookPen }];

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
      patch(() => (controller.signal.aborted ? { status: 'stopped' } : { status: 'error', error: cause instanceof Error ? cause.message : 'Réessaie dans un instant.' }));
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-6rem)] max-w-3xl flex-col max-lg:-mb-36 lg:min-h-[calc(100dvh-9rem)]">
      {turns.length > 0 && <h1 className="sr-only">Assistant</h1>}
      {!turns.length && (
        <div className="my-auto pb-6 sm:py-10">
          <div aria-hidden="true" className="flex h-14 w-32 items-end justify-between rounded-b-lg border-b-[12px] border-human px-3">{[20, 20, 40, 20, 30].map((height, index) => <span key={index} className={`tick rounded-t ${index === 4 ? 'w-3 bg-agent' : 'w-1.5 bg-human'}`} style={{ height, '--i': index * 6 } as React.CSSProperties} />)}</div>
          <h1 className="mt-7 text-[2rem] sm:text-[2.75rem]">Demande à tes chiffres</h1>
          <p className="mt-3 text-lg text-muted">Chaque réponse montre les chiffres qu’elle utilise.</p>
          <div className="mt-6 grid gap-3 sm:mt-8 sm:grid-cols-3">
            {QUESTIONS.map(({ text, icon: Icon }) => (
              <button key={text} type="button" onClick={() => ask(text)} className="panel grid cursor-pointer content-between gap-6 text-left max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-4 font-semibold leading-snug transition-[translate,border-color] hover:-translate-y-0.5 hover:border-human focus-visible:outline-2 focus-visible:outline-foreground"><Icon size={20} aria-hidden="true" />{text}</button>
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
                {turn.answer ? <p>{turn.answer}</p> : turn.status === 'pending' && <p className="text-muted">Je lis tes chiffres…</p>}
                {turn.status === 'stopped' && <p className="mt-3 text-base text-muted">Réponse arrêtée.</p>}
                {turn.status === 'error' && <p role="alert" className="mt-3 text-base"><strong>La réponse n’est pas arrivée.</strong> {turn.error}</p>}
              </div>
              {turn.evidence.map((evidence, index) => <Proof key={index} evidence={evidence} />)}
            </div>
          </article>
        ))}
        <div ref={end} className="scroll-mb-48" />
      </div>
      <form onSubmit={(event: FormEvent) => { event.preventDefault(); void ask(question); }} className="sticky bottom-0 mt-auto bg-background pb-[calc(5.25rem+max(1rem,env(safe-area-inset-bottom)))] pt-2 lg:pb-4">
        <div className="flex items-center gap-2 rounded-2xl border border-border bg-white p-2 shadow-[var(--card-shadow)] focus-within:border-foreground focus-within:ring-1 focus-within:ring-foreground">
          <TextField aria-label="Ta question" value={question} onChange={setQuestion} className="bare-field min-w-0 flex-1"><Input placeholder="Pose ta question" className="h-11 w-full min-w-0 border-0 bg-transparent px-3 text-base shadow-none outline-none" /></TextField>
          {busy ? <Button isIconOnly variant="outline" aria-label="Arrêter la réponse" className="size-11" onPress={() => abort.current?.abort()}><Square size={16} aria-hidden="true" /></Button> : <Button isIconOnly type="submit" aria-label="Envoyer la question" className="size-11" isDisabled={!question.trim()}><ArrowUp size={20} aria-hidden="true" /></Button>}
        </div>
        <p className="mt-2.5 text-center text-sm text-muted">{demo ? 'En démonstration, les réponses sont calculées sans modèle d’IA.' : 'Seules ta question et tes statistiques sont envoyées au modèle. Jamais ton code.'}</p>
      </form>
    </div>
  );
}

function Proof({ evidence }: { evidence: Evidence }) {
  const day = (date: string) => formatDay(date, { day: 'numeric', month: 'long' });
  const show = (value: unknown) => (typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value));
  return (
    <aside aria-label="Chiffres utilisés" className="panel">
      <h3 className="text-base">Chiffres utilisés</h3>
      <p className="text-sm text-muted">{evidence.from === evidence.to ? `Le ${day(evidence.to)}` : `Du ${day(evidence.from)} au ${day(evidence.to)}`}, avec <span className="mono text-[0.9em]">{evidence.tool}</span></p>
      <dl className="mt-3 text-[0.9375rem]">{Object.entries(evidence.result).map(([label, value]) => <div key={label} className="flex justify-between gap-4 border-t border-border py-2.5"><dt className="min-w-0 truncate">{label}</dt><dd className="text-right font-semibold [overflow-wrap:anywhere]">{show(value)}</dd></div>)}</dl>
    </aside>
  );
}
