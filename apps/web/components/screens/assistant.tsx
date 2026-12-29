'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button, Input, TextField } from '@heroui/react';
import { formatDay, type Evidence } from '@tickwise/core';
import { useSource } from '../providers';

interface Turn { id: number; question: string; answer: string; evidence: Evidence[]; status: 'pending' | 'done' | 'stopped' | 'error'; error?: string }
const QUESTIONS = ['Quel projet coûte le plus en IA ?', 'Où est passé mon temps cette semaine ?', 'Prépare mon résumé du jour'];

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
    <div className="page flex min-h-[calc(100dvh-6rem)] flex-col pt-12 lg:pt-16">
      <h1 className={turns.length ? 'text-2xl' : 'max-w-[12ch] text-[clamp(3rem,9vw,7.5rem)] tracking-[-0.05em]'}>{turns.length ? 'Assistant' : 'Demande à tes chiffres.'}</h1>
      {!turns.length && (
        <div className="mt-12 grid max-w-3xl">
          {QUESTIONS.map((text) => (
            <button key={text} type="button" onClick={() => ask(text)} className="group flex min-h-16 cursor-pointer items-center gap-5 border-t border-border py-3 text-left text-xl font-bold tracking-tight last:border-b hover:bg-peach focus-visible:outline-3 focus-visible:outline-foreground sm:text-2xl">
              <span aria-hidden="true" className="h-6 w-1 bg-human transition-[height] group-hover:h-10" />{text}
            </button>
          ))}
        </div>
      )}
      <div className="grid gap-16 py-10" aria-live="polite" aria-busy={busy}>
        {turns.map((turn) => (
          <article key={turn.id} className="grid gap-6">
            <h2 className="max-w-[24ch] text-[clamp(1.75rem,4.5vw,3.5rem)]">{turn.question}</h2>
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-16">
              <div className="text-xl leading-relaxed">
                {turn.answer ? <p>{turn.answer}</p> : turn.status === 'pending' && <p className="text-muted">Je lis tes chiffres…</p>}
                {turn.status === 'stopped' && <p className="mt-3 text-base text-muted">Réponse arrêtée.</p>}
                {turn.status === 'error' && <p role="alert" className="mt-3 text-base"><strong>La réponse n’est pas arrivée.</strong> {turn.error}</p>}
              </div>
              {turn.evidence.map((evidence, index) => <Proof key={index} evidence={evidence} />)}
            </div>
          </article>
        ))}
        <div ref={end} className="scroll-mb-40" />
      </div>
      <form onSubmit={(event: FormEvent) => { event.preventDefault(); void ask(question); }} className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] mt-auto border-t-4 border-human bg-background pb-4 pt-4 lg:bottom-0 lg:pb-6">
        <div className="flex gap-3">
          <TextField aria-label="Ta question" value={question} onChange={setQuestion} className="min-w-0 flex-1"><Input placeholder="Ta question" className="h-14 w-full min-w-0 text-lg" /></TextField>
          {busy ? <Button variant="outline" className="h-14 px-6" onPress={() => abort.current?.abort()}>Arrêter</Button> : <Button type="submit" className="h-14 px-6" isDisabled={!question.trim()}>Demander</Button>}
        </div>
        <p className="mt-2 text-sm text-muted">{demo ? 'En démonstration, les réponses sont calculées sans modèle d’IA.' : 'Seules ta question et tes statistiques sont envoyées au modèle. Jamais ton code.'}</p>
      </form>
    </div>
  );
}

function Proof({ evidence }: { evidence: Evidence }) {
  const day = (date: string) => formatDay(date, { day: 'numeric', month: 'long' });
  const show = (value: unknown) => (typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value));
  return (
    <aside aria-label="Chiffres utilisés" className="self-start bg-white p-6">
      <h3 className="text-lg">Chiffres utilisés</h3>
      <p className="text-muted">{evidence.from === evidence.to ? `Le ${day(evidence.to)}` : `Du ${day(evidence.from)} au ${day(evidence.to)}`}, avec <span className="mono text-[0.9em]">{evidence.tool}</span></p>
      <dl className="mt-4">{Object.entries(evidence.result).map(([label, value]) => <div key={label} className="flex justify-between gap-4 border-t border-border py-2.5"><dt className="min-w-0 truncate">{label}</dt><dd className="mono text-right font-bold [overflow-wrap:anywhere]">{show(value)}</dd></div>)}</dl>
    </aside>
  );
}
