'use client';

import { createContext, use, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { I18nProvider, Toast } from '@heroui/react';
import { RouterProvider } from 'react-aria-components';
import { addEnglish, type Locale, localeTag, readLocaleFrom } from '@tickwise/core';
import { ENGLISH } from '@/lib/english';
import { useInstallOffer } from '@/lib/use-install';
import { ApiSource, DemoSource, type Source } from '@/lib/source';

const LocaleContext = createContext<Locale>('fr');
addEnglish(ENGLISH);
// Dans le navigateur, la page porte sa langue. Sur le serveur, deux visiteurs peuvent lire deux langues en même temps : chaque rendu a la sienne.
readLocaleFrom(() => {
  if (typeof document !== 'undefined') return document.documentElement.lang === 'en' ? 'en' : 'fr';
  try { return use(LocaleContext); } catch { return 'fr'; }
});

const SourceContext = createContext<{ source: Source; demo: boolean; serverDay: string } | null>(null);

export function useSource() {
  const value = useContext(SourceContext);
  if (!value) throw new Error('useSource doit être utilisé dans Providers.');
  return value;
}

const never = () => () => {};
/** The person's current day. The first display repeats the server's day, which can differ around midnight: React needs both to match. */
export function useToday(): string {
  const { source, demo, serverDay } = useSource();
  return useSyncExternalStore(never, () => source.currentDate(), () => (demo ? source.currentDate() : serverDay));
}

export function Providers({ language, ...props }: { language: Locale; demo: boolean; serverDay: string; children: ReactNode }) {
  return <LocaleContext value={language}><Tools {...props} /></LocaleContext>;
}

function Tools({ demo, serverDay, children }: { demo: boolean; serverDay: string; children: ReactNode }) {
  const router = useRouter();
  useInstallOffer();
  const source = useMemo(() => (demo ? new DemoSource() : new ApiSource()), [demo]);
  const value = useMemo(() => ({ source, demo, serverDay }), [source, demo, serverDay]);
  return (
    <I18nProvider locale={localeTag()}><SourceContext value={value}>
      <RouterProvider navigate={router.push}>
        {children}
        <Toast.Provider placement="top" />
      </RouterProvider>
    </SourceContext></I18nProvider>
  );
}
