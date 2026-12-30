'use client';

import Link from 'next/link';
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
const WIDGETS = words([['Today', Timer], ['Current project', FolderKanban], ['AI agents', Banknote], ['Goals', Target], ['Rhythm', GaugeIcon], ['Languages and files', Languages]] as const);
const QUESTIONS = words([
  ['Does my code go anywhere?', 'No. Tickwise sends durations, file names and line counts. The contents of your code, your prompts and your keystrokes stay with you. You can hide names too.'],
  ['How does it know what the AI wrote?', 'It reads the data the agent publishes itself. If a line has no certain author, it’s marked “unknown”. It is never credited to the AI by guesswork.'],
  ['Is the cost shown my bill?', 'No, it’s an estimate. It’s based on the tokens and the model’s known price that day.'],
  ['Will my team see everything?', 'No. Each person chooses what they share, project by project. There is no score and no ranking.'],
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
  const enter = demo ? { href: '/app', label: t('Open the demo') } : { href: '/sign-in', label: t('Sign in') };
  return (
    <div ref={root} className="overflow-x-clip bg-white">
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md">
        <div className="page flex h-16 items-center justify-between gap-4">
          <Logo className="h-5 sm:h-6" />
          <nav aria-label={t('Sections')} className="hidden gap-1 text-[0.9375rem] font-medium md:flex">
            {[['#agents', t('AI agents')], ['#mesures', t('Dashboard')], ['#editeur', 'VS Code'], ['#prive', t('Privacy')]].map(([href, label]) => <a key={href} href={href} className="rounded-lg px-3 py-2 hover:bg-default">{label}</a>)}
            <Link href="/docs" className="rounded-lg px-3 py-2 hover:bg-default">{t('Documentation')}</Link>
          </nav>
          <div className="flex items-center gap-1"><LanguageButton className="max-sm:hidden" /><LinkButton href={enter.href}>{demo ? t('Demo') : t('Sign in')}</LinkButton></div>
        </div>
      </header>

      <main>
        <section className="px-2 sm:px-3">
          <div className="relative grid overflow-hidden rounded-[1.75rem] bg-frame lg:h-[min(47rem,calc(100svh-5rem))] lg:min-h-[37rem] lg:grid-cols-[1fr_1.05fr]">
            <div className="z-10 flex flex-col justify-center px-6 pt-12 sm:px-12 lg:py-12 lg:pl-[max(3rem,calc((100vw-88rem)/2+3.25rem))] lg:pr-0">
              <h1 className="text-[clamp(2.6rem,5.1vw,4.75rem)] leading-[1] tracking-[-0.045em]">{t('Your code and your agents, on the same scale')}</h1>
              <p className="mt-6 max-w-[44ch] text-lg text-foreground/80">{t('Tickwise measures your coding time and your AI agents’ time. It’s open source and made to run on your own server.')}</p>
              <div className="mt-8 flex flex-wrap gap-3"><LinkButton href={enter.href} size="lg" className="h-13 px-6 text-base">{enter.label}<ArrowRight size={18} aria-hidden="true" /></LinkButton><a href={REPOSITORY} className="inline-flex h-13 items-center gap-2 rounded-xl px-5 font-semibold hover:bg-white/70"><Code2 size={18} aria-hidden="true" />{t('Read the code')}</a></div>
            </div>
            <div className="relative min-h-[23rem] sm:min-h-[30rem]">
              <Crown points={points} timeZone={demoSettings.timezone} now={DEMO_NOW} />
              <p className="absolute inset-x-0 bottom-5 flex justify-center gap-6 text-[0.9375rem] font-semibold lg:bottom-8"><span className="flex items-center gap-2"><Mark who="human" />{t('{0} you', formatDuration(totals.human_seconds))}</span><span className="flex items-center gap-2"><Mark who="agent" />{t('{0} agents', formatDuration(totals.agent_seconds))}</span></p>
            </div>
          </div>
        </section>

        <section id="agents" className="page scroll-mt-16 py-20 lg:py-32">
          <h2 data-rise className="max-w-[20ch] text-[clamp(2rem,4.4vw,3.75rem)] tracking-[-0.04em]">{t('Three agents for one hour: how much is that?')}</h2>
          <div className="mt-10 grid items-stretch gap-4 lg:mt-14 lg:grid-cols-2 lg:gap-5">
            <Picture src="/images/agents-paralleles.webp" alt={t('Three long blue blocks side by side above an orange ruler.')} />
            <div className="flex flex-col justify-between gap-12 rounded-[1.5rem] bg-glacier p-7 sm:p-10">
              <div data-lanes aria-hidden="true" className="grid gap-2">
                {[0, 1, 2].map((lane) => <span key={lane} data-lane className="block h-9 origin-left rounded-lg bg-agent sm:h-11" />)}
                <span className="mt-1 h-3 rounded-b-md border-x-2 border-b-2 border-foreground" />
              </div>
              <div>
                <dl className="flex flex-wrap gap-x-12 gap-y-4"><div><dt>{t('Agent time')}</dt><dd className="text-5xl font-extrabold tracking-[-0.045em]">{formatDuration(3 * 3600)}</dd></div><div><dt>{t('On the clock')}</dt><dd className="text-5xl font-extrabold tracking-[-0.045em]">{formatDuration(3600)}</dd></div></dl>
                <p className="mt-6 max-w-[44ch] text-lg">{t('Tickwise keeps both numbers. Your own time stays separate, always in orange. Your agents are always in blue.')}</p>
              </div>
            </div>
          </div>
        </section>

        <section id="mesures" className="scroll-mt-16 bg-background py-20 lg:py-28">
          <div className="page">
            <div data-rise className="mx-auto max-w-3xl text-center"><h2 className="text-[clamp(2rem,4.4vw,3.75rem)] tracking-[-0.04em]">{t('Your whole day on one screen')}</h2><p className="mx-auto mt-5 max-w-[52ch] text-lg text-muted">{t('Time, projects, languages, agents and what they cost. You take it in at a glance, then dig into the detail.')}</p></div>
            <div className="mt-12 [perspective:1600px] lg:mt-16">
              <div data-tilt className="overflow-hidden rounded-xl border border-border bg-white shadow-[0_40px_80px_-40px_rgb(20_21_15/0.35)] sm:rounded-[1.25rem]">
                <picture><source media="(max-width: 640px)" srcSet={t('/images/overview-mobile.webp')} width={780} height={1200} />{/* eslint-disable-next-line @next/next/no-img-element */}<img src={t('/images/overview.webp')} width={2160} height={1290} loading="lazy" alt={t('The Tickwise dashboard: key numbers, activity per quarter hour and the day over 24 hours.')} className="block h-auto w-full" /></picture>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
              <Feature title={t('Your rhythm over a month')} text={t('Each square is a day. The more orange it is, the more you coded.')}><MonthHeat points={month} timeZone={demoSettings.timezone} /></Feature>
              <Feature title={t('Goals that fit you')} text={t('A time to reach, or a cost to stay under.')}><div className="divide-y divide-border">{goals.map((goal) => <GoalLine key={goal.id} goal={goal} />)}</div></Feature>
              <Feature title={t('What your agents cost')} text={t('Estimated from the tokens and that day’s prices. This is not a bill.')}><p className="text-6xl font-extrabold tracking-[-0.05em]">{formatUsd(totals.ai_cost_usd)}</p><p className="mt-3 text-muted">{t('for the sample day, by model, by project and by tool')}</p></Feature>
            </div>
          </div>
        </section>

        <section id="editeur" className="page scroll-mt-16 py-20 lg:py-32">
          <div data-rise className="grid items-end gap-6 lg:grid-cols-[1.3fr_1fr]"><h2 className="text-[clamp(2rem,4.4vw,3.75rem)] tracking-[-0.04em]">{t('It all fits in VS Code')}</h2><p className="max-w-[48ch] text-lg text-muted">{t('Today’s time sits in the status bar. Six widgets show the rest, in your theme’s colours. Arrange them and hide them as you like.')}</p></div>
          <div data-rise className="mt-10 overflow-hidden rounded-xl border border-border shadow-[0_40px_80px_-40px_rgb(20_21_15/0.35)] sm:rounded-[1.25rem] lg:mt-14">
            <picture><source media="(max-width: 640px)" srcSet={t('/images/vscode-mobile-en.webp')} width={700} height={1664} />{/* eslint-disable-next-line @next/next/no-img-element */}<img src={t('/images/vscode-en.webp')} width={2040} height={1290} loading="lazy" alt={t('The Tickwise extension in VS Code: widgets on the left, code on the right, today’s time in the status bar.')} className="block h-auto w-full" /></picture>
          </div>
          <ul data-rise className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{WIDGETS.map(([name, Icon]) => <li key={name} className="flex flex-col justify-between gap-8 rounded-2xl bg-default p-4 font-semibold leading-snug"><Icon size={20} aria-hidden="true" />{name}</li>)}</ul>
        </section>

        <section id="prive" className="scroll-mt-16 px-2 sm:px-3">
          <div className="grid items-center gap-10 rounded-[1.75rem] bg-peach px-6 py-16 sm:px-12 lg:grid-cols-2 lg:gap-20 lg:px-[max(3rem,calc((100vw-88rem)/2+3.25rem))] lg:py-24">
            <div data-rise>
              <h2 className="text-[clamp(2rem,4.4vw,3.75rem)] tracking-[-0.04em]">{t('You see what leaves')}</h2>
              <p className="mt-5 max-w-[46ch] text-lg">{t('No code, no prompts, no keystrokes. Names you’d rather keep private are hidden on your computer, before anything is sent. Try it.')}</p>
              <div className="mt-8 divide-y divide-foreground/15 border-y border-foreground/15">
                <Toggle isSelected={privacy.hide_file_names} onChange={(value) => setPrivacy({ ...privacy, hide_file_names: value })}>{t('Hide files')}</Toggle>
                <Toggle isSelected={privacy.hide_branch_names} onChange={(value) => setPrivacy({ ...privacy, hide_branch_names: value })}>{t('Hide branches')}</Toggle>
                <Toggle isSelected={privacy.hide_project_names} onChange={(value) => setPrivacy({ ...privacy, hide_project_names: value })}>{t('Hide projects')}</Toggle>
              </div>
            </div>
            <PrivacyPreview privacy={privacy} />
          </div>
        </section>

        <section className="page grid items-center gap-10 py-20 lg:grid-cols-[1.1fr_1fr] lg:gap-20 lg:py-32">
          <Picture src="/images/serveur.webp" alt={t('A small cream home server with an orange ruler around it.')} />
          <div data-rise><h2 className="text-[clamp(2rem,4.4vw,3.75rem)] tracking-[-0.04em]">{t('At home, if you like')}</h2><p className="mt-5 max-w-[46ch] text-lg text-muted">{t('Tickwise is designed to run on your own machine, with your full history. The server is being built. You can already try the website and the extension with sample data.')}</p></div>
        </section>

        <section className="page grid gap-8 pb-20 lg:grid-cols-[1fr_1.6fr] lg:gap-20 lg:pb-32">
          <h2 className="text-[clamp(1.75rem,3vw,2.5rem)] tracking-[-0.035em]">{t('Before you start')}</h2>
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
              <h2 className="max-w-[11ch] text-[clamp(2.4rem,5.5vw,5rem)] leading-none tracking-[-0.045em]">{t('See where your time goes')}</h2>
              <div className="mt-8 flex flex-wrap gap-3"><LinkButton href={enter.href} size="lg" className="h-13 bg-foreground px-6 text-base text-white hover:bg-foreground/85">{enter.label}<ArrowRight size={18} aria-hidden="true" /></LinkButton><a href={REPOSITORY} className="inline-flex h-13 items-center rounded-xl bg-white px-6 font-semibold hover:bg-white/85">{t('View on GitHub')}</a></div>
            </div>
          </div>
        </section>
      </main>
      <footer className="page flex flex-wrap items-center justify-between gap-4 py-8"><Logo className="h-5" /><p className="text-[0.9375rem] text-muted">{t('The numbers on this page are examples.')}</p><Link href="/docs" className="font-semibold underline decoration-border decoration-2 underline-offset-4 hover:decoration-human">{t('Documentation')}</Link><LanguageButton className="-ml-3 sm:hidden" /></footer>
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
