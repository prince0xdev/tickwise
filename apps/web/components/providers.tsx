'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { I18nProvider, Toast } from '@heroui/react';
import { RouterProvider } from 'react-aria-components';
import { ApiSource, DemoSource, type Source } from '@/lib/source';

const SourceContext = createContext<{ source: Source; demo: boolean } | null>(null);

export function useSource() {
  const value = useContext(SourceContext);
  if (!value) throw new Error('useSource doit être utilisé dans Providers.');
  return value;
}

export function Providers({ demo, children }: { demo: boolean; children: ReactNode }) {
  const router = useRouter();
  const value = useMemo(() => ({ source: demo ? new DemoSource() : new ApiSource(), demo }), [demo]);
  return (
    <I18nProvider locale="fr-FR"><SourceContext value={value}>
      <RouterProvider navigate={router.push}>
        {children}
        <Toast.Provider placement="top" />
      </RouterProvider>
    </SourceContext></I18nProvider>
  );
}
