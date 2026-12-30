'use client';

import { Accordion } from '@heroui/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Banknote, Code2, FolderKanban, Gauge as GaugeIcon, Languages, Target, Timer } from 'lucide-react';
import { addDays, DEFAULT_PRIVACY, DEMO_NOW, DEMO_TODAY, demoGoalProgress, demoGoals, demoSettings, demoTimeline, demoToday, formatDuration, formatUsd, type Privacy, t, words } from '@tickwise/core';
import { MonthHeat } from '../charts';
import { Crown } from '../crown';
import { GoalLine } from '../goal';
import { LanguageButton } from '../language';
import { PrivacyPreview } from '../privacy-preview';
import { useSource } from '../providers';
import { LinkButton, Logo, Mark, Toggle } from '../ui';

const REPOSITORY = 'https://github.com/prince0xdev/tickwise';
const { points } = demoTimeline(DEMO_TODAY, DEMO_TODAY, '15m');
const month = demoTimeline(addDays(DEMO_TODAY, -29), DEMO_TODAY, 'day').points;
const { totals } = demoToday();
const goals = demoGoals.slice(0, 2).map((goal) => ({ ...goal, progress: demoGoalProgress(goal) }));
const WIDGETS = words([['Aujourd’hui', Timer], ['Projet en cours', FolderKanban], ['Agents IA', Banknote], ['Objectifs', Target], ['Rythme', GaugeIcon], ['Langages et fichiers', Languages]] as const);
const QUESTIONS = words([
  ['Est-ce que mon code part quelque part ?', 'Non. Tickwise envoie des durées, des noms de fichiers et des nombres de lignes. Le contenu du code, tes prompts et tes frappes restent chez toi. Tu peux aussi masquer les noms.'],
  ['Comment sait-il ce que l’IA a écrit ?', 'Il lit les données que l’agent publie lui-même. Si une ligne n’a pas d’auteur sûr, elle est classée « inconnue ». Elle n’est jamais donnée à l’IA au hasard.'],
  ['Le coût affiché, c’est ma facture ?', 'Non, c’est une estimation. Elle est calculée avec les tokens et le tarif connu du modèle ce jour-là.'],
  ['Mon équipe verra tout ?', 'Non. Chaque personne choisit ce qu’elle partage, projet par projet. Il n’y a ni score ni classement.'],
]);

/** Animates the page on scroll. Without JavaScript or with reduced motion, everything is already visible. */
function useMotion() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let undo = () => {};
    let gone = false;
    void Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (gone) return;
      gsap.registerPlugin(ScrollTrigger);
      const context = gsap.context(() => {
        gsap.utils.toArray<HTMLElement>('[data-rise]').forEach((item) => {
          if (item.getBoundingClientRect().top < innerHeight) return;
          gsap.from(item, { y: 36, opacity: 0, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: item, start: 'top 90%', once: true } });
        });
        gsap.from('[data-tilt]', { rotateX: 32, scale: 0.88, y: 50, ease: 'none', scrollTrigger: { trigger: '[data-tilt]', start: 'top bottom', end: 'top 20%', scrub: 0.6 } });
        gsap.from('[data-lane]', { scaleX: 0.04, ease: 'power1.out', stagger: 0.25, scrollTrigger: { trigger: '[data-lanes]', start: 'top 85%', end: 'top 35%', scrub: 0.6 } });
        gsap.fromTo('[data-drift]', { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: '[data-drift]', start: 'top bottom', end: 'bottom top', scrub: true } });
      }, root);
      undo = () => context.revert();
    });
    return () => { gone = true; undo(); };
  }, []);
  return root;
}

export function Landing() {
  const { demo } = useSource();
  const root = useMotion();
  const [privacy, setPrivacy] = useState<Privacy>({ ...DEFAULT_PRIVACY, hide_file_names: true });
  const enter = demo ? { href: '/app', label: t('Ouvrir la démonstration') } : { href: '/connexion', label: t('Se connecter') };
  return (
    <div ref={root} className="overflow-x-clip bg-white">
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md">
        <div className="page flex h-16 items-center justify-between gap-4">
          <Logo className="h-5 sm:h-6" />
          <nav aria-label={t('Sections')} className="hidden gap-1 text-[0.9375rem] font-medium md:flex">
            {[['#agents', t('Agents IA')], ['#mesures', t('Tableau de bord')], ['#editeur', 'VS Code'], ['#prive', t('Confidentialité')]].map(([href, label]) => <a key={href} href={href} className="rounded-lg px-3 py-2 hover:bg-default">{label}</a>)}
          </nav>
          <div className="flex items-center gap-1"><LanguageButton className="max-sm:hidden" /><LinkButton href={enter.href}>{demo ? t('Démonstration') : t('Connexion')}</LinkButton></div>
        </div>
      </header>

      <main>
        <section className="px-2 sm:px-3">
          <div className="relative grid overflow-hidden rounded-[1.75rem] bg-frame lg:h-[min(47rem,calc(100svh-5rem))] lg:min-h-[37rem] lg:grid-cols-[1fr_1.05fr]">
            <div className="z-10 flex flex-col justify-center px-6 pt-12 sm:px-12 lg:py-12 lg:pl-[max(3rem,calc((100vw-88rem)/2+3.25rem))] lg:pr-0">
              <h1 className="text-[clamp(2.6rem,5.1vw,4.75rem)] leading-[1] tracking-[-0.045em]">{t('Ton code et tes agents, à la même échelle')}</h1>
              <p className="mt-6 max-w-[44ch] text-lg text-foreground/80">{t('Tickwise mesure ton temps de code et celui de tes agents IA. Il est open source et prévu pour tourner sur ton propre serveur.')}</p>
              <div className="mt-8 flex flex-wrap gap-3"><LinkButton href={enter.href} size="lg" className="h-13 px-6 text-base">{enter.label}<ArrowRight size={18} aria-hidden="true" /></LinkButton><a href={REPOSITORY} className="inline-flex h-13 items-center gap-2 rounded-xl px-5 font-semibold hover:bg-white/70"><Code2 size={18} aria-hidden="true" />{t('Lire le code')}</a></div>
            </div>
            <div className="relative min-h-[23rem] sm:min-h-[30rem]">
              <Crown points={points} timeZone={demoSettings.timezone} now={DEMO_NOW} />
              <p className="absolute inset-x-0 bottom-5 flex justify-center gap-6 text-[0.9375rem] font-semibold lg:bottom-8"><span className="flex items-center gap-2"><Mark who="human" />{t('{0} toi', formatDuration(totals.human_seconds))}</span><span className="flex items-center gap-2"><Mark who="agent" />{t('{0} agents', formatDuration(totals.agent_seconds))}</span></p>
            </div>
          </div>
        </section>

        <section id="agents" className="page scroll-mt-16 py-20 lg:py-32">
          <h2 data-rise className="max-w-[20ch] text-[clamp(2rem,4.4vw,3.75rem)] tracking-[-0.04em]">{t('Trois agents pendant une heure, ça fait combien ?')}</h2>
          <div className="mt-10 grid items-stretch gap-4 lg:mt-14 lg:grid-cols-2 lg:gap-5">
            <Picture src="/images/agents-paralleles.webp" alt={t('Trois longs blocs bleus en parallèle au-dessus d’une règle orange.')} />
            <div className="flex flex-col justify-between gap-12 rounded-[1.5rem] bg-glacier p-7 sm:p-10">
              <div data-lanes aria-hidden="true" className="grid gap-2">
                {[0, 1, 2].map((lane) => <span key={lane} data-lane className="block h-9 origin-left rounded-lg bg-agent sm:h-11" />)}
                <span className="mt-1 h-3 rounded-b-md border-x-2 border-b-2 border-foreground" />
              </div>
              <div>
                <dl className="flex flex-wrap gap-x-12 gap-y-4"><div><dt>{t('Temps d’agent')}</dt><dd className="text-5xl font-extrabold tracking-[-0.045em]">{formatDuration(3 * 3600)}</dd></div><div><dt>{t('Au calendrier')}</dt><dd className="text-5xl font-extrabold tracking-[-0.045em]">{formatDuration(3600)}</dd></div></dl>
                <p className="mt-6 max-w-[44ch] text-lg">{t('Tickwise garde les deux chiffres. Ton propre temps reste à part, toujours en orange. Tes agents sont toujours en bleu.')}</p>
              </div>
            </div>
          </div>
        </section>

        <section id="mesures" className="scroll-mt-16 bg-background py-20 lg:py-28">
          <div className="page">
            <div data-rise className="mx-auto max-w-3xl text-center"><h2 className="text-[clamp(2rem,4.4vw,3.75rem)] tracking-[-0.04em]">{t('Ta journée entière sur un écran')}</h2><p className="mx-auto mt-5 max-w-[52ch] text-lg text-muted">{t('Le temps, les projets, les langages, les agents et leur coût. Tout se lit d’un coup d’œil, puis se détaille.')}</p></div>
            <div className="mt-12 [perspective:1600px] lg:mt-16">
              <div data-tilt className="overflow-hidden rounded-xl border border-border bg-white shadow-[0_40px_80px_-40px_rgb(20_21_15/0.35)] sm:rounded-[1.25rem]">
                <picture><source media="(max-width: 640px)" srcSet={t('/images/apercu-mobile.webp')} width={780} height={1200} />{/* eslint-disable-next-line @next/next/no-img-element */}<img src={t('/images/apercu.webp')} width={2160} height={1290} loading="lazy" alt={t('Le tableau de bord de Tickwise : chiffres clés, activité par quart d’heure et journée sur 24 heures.')} className="block h-auto w-full" /></picture>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
              <Feature title={t('Ton rythme sur un mois')} text={t('Chaque case est un jour. Plus elle est orange, plus tu as codé.')}><MonthHeat points={month} /></Feature>
              <Feature title={t('Des objectifs à ta mesure')} text={t('Un temps à atteindre, ou un coût à ne pas dépasser.')}><div className="divide-y divide-border">{goals.map((goal) => <GoalLine key={goal.id} goal={goal} />)}</div></Feature>
              <Feature title={t('Le coût de tes agents')} text={t('Estimé avec les tokens et le tarif du jour. Ce n’est pas une facture.')}><p className="text-6xl font-extrabold tracking-[-0.05em]">{formatUsd(totals.ai_cost_usd)}</p><p className="mt-3 text-muted">{t('pour la journée d’exemple, par modèle, par projet et par outil')}</p></Feature>
            </div>
          </div>
        </section>

        <section id="editeur" className="page scroll-mt-16 py-20 lg:py-32">
          <div data-rise className="grid items-end gap-6 lg:grid-cols-[1.3fr_1fr]"><h2 className="text-[clamp(2rem,4.4vw,3.75rem)] tracking-[-0.04em]">{t('Tout tient dans VS Code')}</h2><p className="max-w-[48ch] text-lg text-muted">{t('Le temps du jour est dans la barre d’état. Six widgets montrent le reste, dans les couleurs de ton thème. Tu les ranges et tu les masques comme tu veux.')}</p></div>
          <div data-rise className="mt-10 overflow-hidden rounded-xl border border-border shadow-[0_40px_80px_-40px_rgb(20_21_15/0.35)] sm:rounded-[1.25rem] lg:mt-14">
            <picture><source media="(max-width: 640px)" srcSet={t('/images/vscode-mobile.webp')} width={700} height={1664} />{/* eslint-disable-next-line @next/next/no-img-element */}<img src={t('/images/vscode.webp')} width={2040} height={1290} loading="lazy" alt={t('L’extension Tickwise dans VS Code : les widgets à gauche, le code à droite, le temps du jour dans la barre d’état.')} className="block h-auto w-full" /></picture>
          </div>
          <ul data-rise className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{WIDGETS.map(([name, Icon]) => <li key={name} className="flex flex-col justify-between gap-8 rounded-2xl bg-default p-4 font-semibold leading-snug"><Icon size={20} aria-hidden="true" />{name}</li>)}</ul>
        </section>

        <section id="prive" className="scroll-mt-16 px-2 sm:px-3">
          <div className="grid items-center gap-10 rounded-[1.75rem] bg-peach px-6 py-16 sm:px-12 lg:grid-cols-2 lg:gap-20 lg:px-[max(3rem,calc((100vw-88rem)/2+3.25rem))] lg:py-24">
            <div data-rise>
              <h2 className="text-[clamp(2rem,4.4vw,3.75rem)] tracking-[-0.04em]">{t('Tu vois ce qui part')}</h2>
              <p className="mt-5 max-w-[46ch] text-lg">{t('Ni code, ni prompt, ni frappe. Les noms qui te gênent sont masqués sur ton poste, avant l’envoi. Essaie.')}</p>
              <div className="mt-8 divide-y divide-foreground/15 border-y border-foreground/15">
                <Toggle isSelected={privacy.hide_file_names} onChange={(value) => setPrivacy({ ...privacy, hide_file_names: value })}>{t('Masquer les fichiers')}</Toggle>
                <Toggle isSelected={privacy.hide_branch_names} onChange={(value) => setPrivacy({ ...privacy, hide_branch_names: value })}>{t('Masquer les branches')}</Toggle>
                <Toggle isSelected={privacy.hide_project_names} onChange={(value) => setPrivacy({ ...privacy, hide_project_names: value })}>{t('Masquer les projets')}</Toggle>
              </div>
            </div>
            <PrivacyPreview privacy={privacy} />
          </div>
        </section>

        <section className="page grid items-center gap-10 py-20 lg:grid-cols-[1.1fr_1fr] lg:gap-20 lg:py-32">
          <Picture src="/images/serveur.webp" alt={t('Un petit serveur domestique crème, entouré d’une règle orange.')} />
          <div data-rise><h2 className="text-[clamp(2rem,4.4vw,3.75rem)] tracking-[-0.04em]">{t('Chez toi, si tu veux')}</h2><p className="mt-5 max-w-[46ch] text-lg text-muted">{t('Tickwise est conçu pour tourner sur ta propre machine, avec tout ton historique. Le serveur est en construction. Le site et l’extension s’essaient déjà avec des données d’exemple.')}</p></div>
        </section>

        <section className="page grid gap-8 pb-20 lg:grid-cols-[1fr_1.6fr] lg:gap-20 lg:pb-32">
          <h2 className="text-[clamp(1.75rem,3vw,2.5rem)] tracking-[-0.035em]">{t('Avant de commencer')}</h2>
          <Accordion className="border-y border-border">
            {QUESTIONS.map(([question, answer]) => (
              <Accordion.Item key={question} id={question}>
                <Accordion.Heading><Accordion.Trigger className="px-0 py-5 text-lg font-semibold">{question}<Accordion.Indicator className="size-5 text-foreground" /></Accordion.Trigger></Accordion.Heading>
                <Accordion.Panel><Accordion.Body className="max-w-[62ch] px-0 pb-6 text-base">{answer}</Accordion.Body></Accordion.Panel>
              </Accordion.Item>
            ))}
          </Accordion>
        </section>

        <section className="px-2 pb-2 sm:px-3 sm:pb-3">
          <div className="relative overflow-hidden rounded-[1.75rem] bg-[#f43c0c]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/ruban.webp" alt="" loading="lazy" width={1280} height={720} className="h-auto w-full lg:absolute lg:inset-0 lg:h-full lg:object-cover" />
            <div className="relative px-6 pb-12 sm:px-12 lg:px-[max(3rem,calc((100vw-88rem)/2+3.25rem))] lg:py-32">
              <h2 className="max-w-[11ch] text-[clamp(2.4rem,5.5vw,5rem)] leading-none tracking-[-0.045em]">{t('Regarde où va ton temps')}</h2>
              <div className="mt-8 flex flex-wrap gap-3"><LinkButton href={enter.href} size="lg" className="h-13 bg-foreground px-6 text-base text-white hover:bg-foreground/85">{enter.label}<ArrowRight size={18} aria-hidden="true" /></LinkButton><a href={REPOSITORY} className="inline-flex h-13 items-center rounded-xl bg-white px-6 font-semibold hover:bg-white/85">{t('Voir sur GitHub')}</a></div>
            </div>
          </div>
        </section>
      </main>
      <footer className="page flex flex-wrap items-center justify-between gap-4 py-8"><Logo className="h-5" /><p className="text-[0.9375rem] text-muted">{t('Les chiffres de cette page sont un exemple.')}</p><LanguageButton className="-ml-3 sm:hidden" /></footer>
    </div>
  );
}

function Picture({ src, alt }: { src: string; alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <div className="aspect-[4/3] overflow-hidden rounded-[1.5rem] lg:h-full lg:min-h-full lg:w-full"><img data-drift={src.includes('agents') || undefined} src={src} alt={alt} width={1152} height={864} loading="lazy" className="size-full scale-110 object-cover" /></div>;
}

function Feature({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return <article data-rise className="panel flex min-w-0 flex-col justify-between gap-8 sm:p-7"><div>{children}</div><div><h3 className="text-xl">{title}</h3><p className="mt-2 text-muted">{text}</p></div></article>;
}
