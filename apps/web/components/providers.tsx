'use client';

import { createContext, use, useContext, useMemo, type ReactNode } from 'react';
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

const SourceContext = createContext<{ source: Source; demo: boolean } | null>(null);

export function useSource() {
  const value = useContext(SourceContext);
  if (!value) throw new Error('useSource doit être utilisé dans Providers.');
  return value;
}

export function Providers({ language, ...props }: { language: Locale; demo: boolean; children: ReactNode }) {
  return <LocaleContext value={language}><Tools {...props} /></LocaleContext>;
}

function Tools({ demo, children }: { demo: boolean; children: ReactNode }) {
  const router = useRouter();
  useInstallOffer();
  const value = useMemo(() => ({ source: demo ? new DemoSource() : new ApiSource(), demo }), [demo]);
  return (
    <I18nProvider locale={localeTag()}><SourceContext value={value}>
      <RouterProvider navigate={router.push}>
        {children}
        <Toast.Provider placement="top" />
      </RouterProvider>
    </SourceContext></I18nProvider>
  );
}
