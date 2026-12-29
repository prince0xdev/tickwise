'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, Kbd } from '@heroui/react';
import { demoSettings } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { isActive, NAV } from './nav';
import { Palette } from './palette';
import { useSource } from './providers';
import { Logo } from './ui';

const ZoneContext = createContext('UTC');
/** Fuseau choisi dans les réglages : les heures de la règle le suivent. */
export const useTimeZone = () => useContext(ZoneContext);

export function Shell({ children }: { children: ReactNode }) {
  const { demo } = useSource();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const settings = useData('shell-settings', (source) => source.settings());
  const zone = settings.data?.timezone ?? (demo ? demoSettings.timezone : Intl.DateTimeFormat().resolvedOptions().timeZone);

  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);

  return (
    <ZoneContext value={zone}>
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-foreground focus:px-4 focus:py-3 focus:text-background">Aller au contenu</a>
      <header className="page flex items-end justify-between gap-6 pt-5 lg:pt-6">
        <Link href="/app" aria-label="Tickwise, accueil" className="shrink-0 pb-3"><Logo className="h-5 sm:h-7" /></Link>
        <TickNav pathname={pathname} className="hidden lg:block" />
        <div className="flex items-center gap-3 pb-1.5">
          {demo && <span className="hidden bg-peach px-2.5 py-1 text-sm font-semibold sm:block">Données de démonstration</span>}
          <Button variant="outline" onPress={() => setOpen(true)} aria-label="Aller à un écran ou un projet">Aller à <Kbd className="max-lg:hidden">Ctrl+K</Kbd></Button>
        </div>
      </header>
      {demo && <p className="page pt-3 text-sm sm:hidden"><span className="bg-peach px-2 py-1 font-semibold">Données de démonstration</span></p>}
      <main id="contenu" className="pb-28 lg:pb-0">{children}</main>
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] lg:hidden"><TickNav pathname={pathname} className="overflow-x-auto px-3" /></div>
      <Palette isOpen={open} onOpenChange={setOpen} />
    </ZoneContext>
  );
}

/** Les liens sont posés sur une ligne de base. La graduation de la page active est haute et orange. */
function TickNav({ pathname, className }: { pathname: string; className: string }) {
  const active = useRef<HTMLAnchorElement>(null);
  useEffect(() => { active.current?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [pathname]);
  return (
    <nav aria-label="Navigation principale" className={className}>
      <ul className="flex w-max gap-1">
        {NAV.map((item) => {
          const current = isActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link ref={current ? active : undefined} href={item.href} aria-current={current ? 'page' : undefined} className="group flex h-[4.5rem] flex-col items-center justify-end gap-1.5 px-3 pb-2.5">
                <span aria-hidden="true" className={`w-1 origin-bottom transition-[height,background-color] duration-300 ${current ? 'h-7 bg-human' : 'h-2.5 bg-foreground/35 group-hover:h-4 group-hover:bg-foreground'}`} />
                <span className={current ? 'font-extrabold' : 'font-medium'}>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
