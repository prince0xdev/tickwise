'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, Drawer, Kbd } from '@heroui/react';
import { Menu as MenuIcon, Search } from 'lucide-react';
import { t } from '@tickwise/core';
import { DOC_GROUPS, docHref } from '@/lib/docs-nav';
import type { DocEntry } from '@/lib/server/docs';
import { LanguageButton } from '../language';
import { SearchList, SearchModal, useSearchKey } from '../palette';
import { useSource } from '../providers';
import { LinkButton, Logo } from '../ui';

export function DocsShell({ index, children }: { index: DocEntry[]; children: ReactNode }) {
  const { demo } = useSource();
  const pathname = usePathname();
  const [searching, setSearching] = useState(false);
  const [menu, setMenu] = useState(false);
  useSearchKey(useCallback(() => setSearching((value) => !value), []));
  useEffect(() => setMenu(false), [pathname]);
  const entries = index.flatMap((page) => [
    { id: page.href, label: page.title, kind: t('Page'), text: page.intro },
    ...page.sections.map((section) => ({ id: `${page.href}#${section.id}`, label: section.title, kind: page.title, text: section.text })),
  ]);
  return (
    <div className="min-h-dvh bg-white">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-foreground focus:px-4 focus:py-3 focus:text-white">{t('Skip to content')}</a>
      <header className="sticky top-0 z-30 border-b border-border bg-white">
        <div className="page flex h-16 items-center gap-3">
          <Button isIconOnly variant="ghost" aria-label={t('Documentation menu')} aria-haspopup="dialog" onPress={() => setMenu(true)} className="-ml-2 lg:hidden"><MenuIcon size={20} aria-hidden="true" /></Button>
          <Link href="/" aria-label={t('Tickwise, home')}><Logo className="h-[1.1rem] sm:h-5" /></Link>
          <Link href="/docs" className="rounded-lg px-2 py-1 font-semibold text-muted hover:text-foreground max-sm:hidden">{t('Documentation')}</Link>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <Button variant="outline" onPress={() => setSearching(true)} aria-label={t('Search the documentation')} className="gap-2.5 px-3 font-normal text-muted md:w-64 md:justify-start"><Search size={17} aria-hidden="true" /><span className="max-md:sr-only">{t('Search')}</span><Kbd className="ml-auto max-lg:hidden">Ctrl+K</Kbd></Button>
            <LanguageButton className="max-sm:hidden" />
            <LinkButton href="/app" className="max-sm:px-3">{demo ? t('Demo') : t('Open Tickwise')}</LinkButton>
          </div>
        </div>
      </header>
      <div className="page lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12 xl:gap-16">
        <aside className="sticky top-16 hidden h-[calc(100dvh-4rem)] overflow-y-auto py-10 lg:block"><DocsNav index={index} pathname={pathname} /></aside>
        <main id="contenu" className="min-w-0 pb-24 pt-8 lg:pt-12">{children}</main>
      </div>
      <Drawer>
        <Drawer.Backdrop isOpen={menu} onOpenChange={setMenu}>
          <Drawer.Content placement="left"><Drawer.Dialog aria-label={t('Documentation menu')} className="w-72 overflow-y-auto bg-white p-5"><DocsNav index={index} pathname={pathname} /><LanguageButton className="mt-6 -ml-1" /></Drawer.Dialog></Drawer.Content>
        </Drawer.Backdrop>
      </Drawer>
      <SearchModal isOpen={searching} onOpenChange={setSearching} title={t('Search the documentation')}>
        <SearchList entries={entries} label={t('Search the documentation')} placeholder={t('A word or two')} empty={t('Nothing matches. Try another word.')} close={() => setSearching(false)} />
      </SearchModal>
    </div>
  );
}

function DocsNav({ index, pathname }: { index: DocEntry[]; pathname: string }) {
  const root = useRef<HTMLElement>(null);
  // The page being read stays visible in a long menu. Only the menu moves, never the page.
  useEffect(() => {
    const item = root.current?.querySelector<HTMLElement>('[aria-current]'), box = root.current?.parentElement;
    if (!item || !box) return;
    const { bottom, top } = item.getBoundingClientRect(), frame = box.getBoundingClientRect();
    if (bottom > frame.bottom || top < frame.top) box.scrollTop += top - frame.top - frame.height / 2;
  }, [pathname]);
  return (
    <nav ref={root} aria-label={t('Documentation')} className="grid gap-7">
      {DOC_GROUPS.map((group) => (
        <div key={group.title}>
          <p className="pb-1.5 pl-3 text-sm font-medium text-muted">{group.title}</p>
          <ul className="grid gap-0.5">
            {group.pages.map((id) => {
              const href = docHref(id), current = pathname === href;
              return <li key={id}><Link href={href} aria-current={current ? 'page' : undefined} className={`block rounded-xl px-3 py-2 text-[0.9375rem] leading-snug ${current ? 'bg-frame font-bold' : 'text-foreground/80 hover:bg-default'}`}>{index.find((page) => page.href === href)?.title}</Link></li>;
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
