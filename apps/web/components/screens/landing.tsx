'use client';

import { useState, type CSSProperties } from 'react';
import { DEFAULT_PRIVACY, DEMO_TODAY, demoSettings, demoTimeline, demoToday, formatDuration, type Privacy } from '@tickwise/core';
import { PrivacyPreview } from '../privacy-preview';
import { useSource } from '../providers';
import { Ruler } from '../ruler';
import { LinkButton, Logo, Mark, Toggle } from '../ui';

const REPOSITORY = 'https://github.com/prince0xdev/tickwise';
const { points } = demoTimeline(DEMO_TODAY, DEMO_TODAY, '15m');
const { totals } = demoToday();

export function Landing() {
  const { demo } = useSource();
  const [privacy, setPrivacy] = useState<Privacy>({ ...DEFAULT_PRIVACY, hide_file_names: true });
  const enter = demo ? { href: '/app', label: 'Ouvrir la démonstration' } : { href: '/connexion', label: 'Se connecter' };
  return (
    <>
      <header className="page flex items-center justify-between gap-6 py-6"><Logo /><div className="flex items-center gap-2"><a href={REPOSITORY} className="hidden min-h-11 items-center px-3 font-semibold underline-offset-4 hover:underline sm:flex">Code source</a><LinkButton href={enter.href} variant="outline">{demo ? 'Démonstration' : 'Connexion'}</LinkButton></div></header>
      <main>
        <section className="page grid items-end gap-8 pt-10 lg:grid-cols-[1.6fr_1fr] lg:pt-16">
          <h1 className="text-[clamp(3.1rem,9.2vw,8.75rem)] leading-[0.92] tracking-[-0.055em]">Ton code et tes agents, à la même échelle.</h1>
          <div className="lg:pb-3"><p className="max-w-[40ch] text-xl">Tickwise mesure ton temps de code et celui de tes agents IA. Il est open source et prévu pour tourner sur ton propre serveur.</p><div className="mt-7"><LinkButton href={enter.href} size="lg">{enter.label}</LinkButton></div></div>
        </section>
        <section aria-label="Une journée d’exemple" className="pt-4"><Ruler points={points} interval="15m" timeZone={demoSettings.timezone} /></section>

        <section aria-label="Deux temps séparés" className="grid lg:grid-cols-2">
          <div className="bg-peach px-[clamp(1.25rem,4vw,4rem)] py-16 lg:py-24">
            <h2 className="title flex items-center gap-3"><Mark who="human" /> Toi</h2>
            <p className="figure mt-10 text-[clamp(5rem,12vw,11rem)]">{formatDuration(totals.human_seconds)}</p>
            <p className="mt-8 max-w-[44ch] text-lg">Le temps où tu écris, lis et corriges vraiment. Les longues pauses sont retirées, selon un délai que tu règles.</p>
          </div>
          <div className="bg-glacier px-[clamp(1.25rem,4vw,4rem)] py-16 lg:py-24">
            <h2 className="title flex items-center gap-3"><Mark who="agent" /> Tes agents</h2>
            <div aria-hidden="true" className="mt-10 grid max-w-xl gap-2">{[0, 1, 2].map((row) => <span key={row} className="tape flex h-11 items-center bg-agent px-4 font-bold sm:h-14" style={{ '--i': row } as CSSProperties}>1 h</span>)}<span className="mt-1 flex h-3 border-x-2 border-t-2 border-foreground" /><span className="mono text-center text-lg font-bold">1 h au calendrier</span></div>
            <p className="mt-8 max-w-[46ch] text-lg">Trois agents pendant une heure font trois heures d’agent, mais une seule heure au calendrier. Tickwise garde les deux chiffres.</p>
          </div>
        </section>

        <section aria-labelledby="editeur" className="overflow-hidden bg-white">
          <div className="page grid items-center gap-12 py-16 lg:grid-cols-[1fr_1.1fr] lg:gap-20 lg:py-24">
            <div><h2 id="editeur" className="title">Tout tient dans VS Code</h2><p className="mt-5 max-w-[46ch] text-lg text-muted">Le temps du jour est dans la barre d’état. Six widgets montrent le reste, dans les couleurs de ton thème. Tu les ranges et tu les masques comme tu veux.</p>
              <ul className="mt-8 grid gap-x-8 text-xl font-bold sm:grid-cols-2">{['Aujourd’hui', 'Projet en cours', 'Agents IA', 'Objectifs', 'Rythme', 'Langages et fichiers'].map((name) => <li key={name} className="flex items-center gap-4 border-t border-border py-3.5"><span aria-hidden="true" className="h-5 w-1 bg-human" />{name}</li>)}</ul></div>
            <div data-capture-vscode />
          </div>
        </section>

        <section aria-labelledby="prive" className="page grid gap-12 py-16 lg:grid-cols-2 lg:gap-20 lg:py-24">
          <div><h2 id="prive" className="title">Tu vois ce qui part</h2><p className="mt-5 max-w-[46ch] text-lg text-muted">Ni code, ni prompt, ni frappe. Et les noms qui te gênent sont masqués sur ton poste, avant l’envoi. Essaie.</p>
            <div className="mt-8 divide-y divide-border border-y border-border">
              <Toggle isSelected={privacy.hide_file_names} onChange={(value) => setPrivacy({ ...privacy, hide_file_names: value })}>Masquer les fichiers</Toggle>
              <Toggle isSelected={privacy.hide_branch_names} onChange={(value) => setPrivacy({ ...privacy, hide_branch_names: value })}>Masquer les branches</Toggle>
              <Toggle isSelected={privacy.hide_project_names} onChange={(value) => setPrivacy({ ...privacy, hide_project_names: value })}>Masquer les projets</Toggle>
            </div></div>
          <PrivacyPreview privacy={privacy} />
        </section>

        <section aria-labelledby="ouvert" className="bg-human">
          <div aria-hidden="true" className="ruler-marks h-8" />
          <div className="page grid items-end gap-8 py-16 lg:grid-cols-[1.4fr_1fr] lg:py-24"><h2 id="ouvert" className="text-[clamp(2.5rem,6.5vw,6rem)] tracking-[-0.05em]">Le code est ouvert.</h2><div><p className="max-w-[44ch] text-lg">Tickwise est en construction. Le site et l’extension se testent déjà, le serveur arrive ensuite.</p><div className="mt-6"><a href={REPOSITORY} className="inline-flex min-h-12 items-center bg-foreground px-6 font-semibold text-background">Voir le code sur GitHub</a></div></div></div>
        </section>
      </main>
      <footer className="page flex flex-wrap items-center justify-between gap-4 py-8"><Logo className="h-5" /><p className="text-muted">Les chiffres de cette page sont un exemple.</p></footer>
    </>
  );
}
