'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Avatar, Button, Drawer, Dropdown, Kbd } from '@heroui/react';
import { Menu as MenuIcon, PlugZap, Search, type LucideIcon } from 'lucide-react';
import { demoSettings, formatDuration } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { BEYOND_DOCK, DOCK, isActive, NAV_GROUPS } from './nav';
import { Palette } from './palette';
import { useSource } from './providers';
import { attempt, Logo } from './ui';

const ZoneContext = createContext('UTC');
/** Fuseau choisi dans les réglages : les heures des graphiques le suivent. */
export const useTimeZone = () => useContext(ZoneContext);

const dock = (current: boolean) => `grid h-[4.5rem] content-center justify-items-center gap-1 rounded-2xl text-xs font-semibold focus-visible:outline-2 focus-visible:outline-foreground ${current ? 'text-foreground' : 'text-muted'}`;
const DockIcon = ({ icon: Icon, current }: { icon: LucideIcon; current: boolean }) => <span className={`grid h-8 w-12 place-items-center rounded-full transition-colors ${current ? 'bg-human' : ''}`}><Icon size={21} aria-hidden="true" strokeWidth={current ? 2.4 : 1.9} /></span>;

export function Shell({ children }: { children: ReactNode }) {
  const { demo } = useSource();
  const pathname = usePathname();
  const [searching, setSearching] = useState(false);
  const [menu, setMenu] = useState(false);
  const settings = useData('shell-settings', (source) => source.settings());
  const today = useData('shell-today', (source) => source.today());
  const zone = settings.data?.timezone ?? (demo ? demoSettings.timezone : Intl.DateTimeFormat().resolvedOptions().timeZone);
  const more = BEYOND_DOCK.some((item) => isActive(pathname, item.href));
  const live = today.data?.active_ai_sessions ?? 0;

  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearching((value) => !value);
      }
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);
  useEffect(() => setMenu(false), [pathname]);

  const projects = (today.data?.projects ?? []).filter((project) => project.human_seconds > 0).slice(0, 3);
  return (
    <ZoneContext value={zone}>
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-foreground focus:px-4 focus:py-3 focus:text-white">Aller au contenu</a>
      <div className="min-h-dvh bg-frame lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="sticky top-0 hidden h-dvh lg:block"><Sidebar pathname={pathname} projects={projects} /></aside>
        <div className="flex min-h-dvh min-w-0 flex-col">
          <header className="sticky top-0 z-20 flex h-16 items-center gap-2 bg-frame px-5 sm:gap-3 sm:px-6 lg:pl-1 lg:pr-5">
            <Link href="/app" aria-label="Tickwise, accueil" className="lg:hidden"><Logo className="h-[1.1rem]" /></Link>
            <button type="button" onClick={() => setSearching(true)} className="ml-auto flex h-10 cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-white px-3 text-[0.9375rem] text-muted transition-colors hover:border-foreground/30 focus-visible:outline-2 focus-visible:outline-foreground lg:ml-0 lg:w-96" aria-label="Chercher un écran ou un projet">
              <Search size={17} aria-hidden="true" /><span className="max-sm:sr-only">Chercher un écran, un projet</span><Kbd className="ml-auto max-lg:hidden">Ctrl+K</Kbd>
            </button>
            <div className="flex items-center gap-2 sm:gap-3 lg:ml-auto">
              {live > 0 && (
                <Link href="/app/agents" className="hidden items-center gap-2 rounded-full bg-glacier px-3 py-1.5 text-sm font-semibold sm:flex">
                  <span aria-hidden="true" className="pulse size-2 rounded-full bg-agent" />{live} agent{live > 1 ? 's' : ''} au travail
                </Link>
              )}
              {demo && <span className="rounded-full border border-border bg-white px-3 py-1.5 text-sm font-semibold max-md:order-first max-md:border-0 max-md:bg-transparent max-md:px-1 max-md:font-medium max-md:text-muted">Démo<span className="max-md:sr-only">nstration</span></span>}
              <Account demo={demo} />
            </div>
          </header>
          <main id="contenu" className="flex-1 bg-background px-5 pb-36 pt-8 sm:px-6 lg:mr-3 lg:rounded-t-3xl lg:border lg:border-b-0 lg:border-border lg:px-8 lg:pb-12 lg:pt-8">
            <div className="mx-auto w-full max-w-[84rem]">{children}</div>
          </main>
        </div>
      </div>
      <nav aria-label="Navigation rapide" className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 mx-auto grid max-w-md grid-cols-5 rounded-[1.75rem] border border-border bg-white px-1.5 shadow-[0_18px_40px_-14px_rgb(20_21_15/0.35)] lg:hidden">
        {DOCK.map((item) => {
          const current = isActive(pathname, item.href);
          return <Link key={item.href} href={item.href} aria-current={current ? 'page' : undefined} className={dock(current)}><DockIcon icon={item.icon} current={current} />{item.label}</Link>;
        })}
        <button type="button" onClick={() => setMenu(true)} aria-haspopup="dialog" className={`cursor-pointer ${dock(more)}`}><DockIcon icon={MenuIcon} current={more} />Menu</button>
      </nav>
      <Drawer>
        <Drawer.Backdrop isOpen={menu} onOpenChange={setMenu}>
          <Drawer.Content placement="left"><Drawer.Dialog aria-label="Menu" className="w-72 bg-frame p-0"><Sidebar pathname={pathname} projects={projects} /></Drawer.Dialog></Drawer.Content>
        </Drawer.Backdrop>
      </Drawer>
      <Palette isOpen={searching} onOpenChange={setSearching} />
    </ZoneContext>
  );
}

function Sidebar({ pathname, projects }: { pathname: string; projects: { key: string; label: string; human_seconds: number }[] }) {
  return (
    <div className="flex h-full flex-col gap-y-4 overflow-y-auto px-3 pb-4">
      <Link href="/app" aria-label="Tickwise, accueil" className="flex h-16 shrink-0 items-center px-3"><Logo className="h-[1.35rem]" /></Link>
      <nav aria-label="Navigation principale" className="-mt-3 grid gap-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="px-3 pb-1.5 text-[0.8125rem] font-medium text-muted">{group.title}</p>
            <ul className="grid gap-0.5">
              {group.items.map((item) => {
                const current = isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link href={item.href} aria-current={current ? 'page' : undefined} className={`group relative flex h-9 items-center gap-3 max-lg:h-10 rounded-xl px-3 text-[0.9375rem] transition-colors ${current ? 'bg-white font-bold shadow-[var(--card-shadow)]' : 'font-medium text-foreground/80 hover:bg-white/60'}`}>
                      <span aria-hidden="true" className={`absolute left-1 w-[3px] rounded-full bg-human transition-[height] duration-300 ${current ? 'h-5' : 'h-0 group-hover:h-2'}`} />
                      <item.icon size={18} aria-hidden="true" strokeWidth={current ? 2.4 : 1.9} />{item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        {projects.length > 0 && (
          <div>
            <p className="px-3 pb-1.5 text-[0.8125rem] font-medium text-muted">Aujourd’hui</p>
            <ul className="grid gap-0.5">
              {projects.map((project) => (
                <li key={project.key}><Link href={`/app/projets/${project.key}`} className="flex h-9 items-center justify-between gap-3 rounded-xl px-3 text-[0.9375rem] hover:bg-white/60"><span className="truncate">{project.label}</span><span className="shrink-0 text-sm text-muted">{formatDuration(project.human_seconds)}</span></Link></li>
              ))}
            </ul>
          </div>
        )}
      </nav>
      <Link href="/appareil" className="group mt-auto block shrink-0 overflow-hidden rounded-2xl bg-human p-4 text-[0.9375rem] leading-snug transition-transform hover:-translate-y-0.5">
        <span aria-hidden="true" className="ruler-marks -mx-4 -mt-4 mb-3 block h-3" />
        <span className="flex items-center gap-2 font-bold"><PlugZap size={17} aria-hidden="true" />Connecter VS Code</span>
        <span className="mt-1 block">Ton temps arrive en moins d’une minute.</span>
      </Link>
    </div>
  );
}

function Account({ demo }: { demo: boolean }) {
  const router = useRouter();
  const act = async (key: string) => {
    if (key !== 'sortir') return router.push(key);
    if (demo) return router.push('/');
    if (await attempt(async () => { const response = await fetch('/api/session', { method: 'DELETE' }); if (!response.ok) throw new Error('La déconnexion a échoué.'); })) router.push('/');
  };
  return (
    <Dropdown>
      <Button isIconOnly variant="ghost" aria-label="Mon compte" className="rounded-full"><Avatar className="size-9"><Avatar.Fallback className="bg-foreground text-sm font-bold text-white">{demo ? 'D' : 'T'}</Avatar.Fallback></Avatar></Button>
      <Dropdown.Popover placement="bottom end">
        <Dropdown.Menu onAction={(key) => act(String(key))}>
          <Dropdown.Item id="/app/reglages" textValue="Réglages">Réglages</Dropdown.Item>
          <Dropdown.Item id="/appareil" textValue="Connecter VS Code">Connecter VS Code</Dropdown.Item>
          <Dropdown.Item id="sortir" textValue="Sortir">{demo ? 'Quitter la démonstration' : 'Se déconnecter'}</Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
