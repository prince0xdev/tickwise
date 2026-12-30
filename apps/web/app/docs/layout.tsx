import type { ReactNode } from 'react';
import { DocsShell } from '@/components/docs/shell';
import { docIndex } from '@/lib/server/docs';
import { requestLocale } from '@/lib/server/locale';

export default async function Layout({ children }: { children: ReactNode }) {
  return <DocsShell index={await docIndex(await requestLocale())}>{children}</DocsShell>;
}
