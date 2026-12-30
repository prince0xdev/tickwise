import type { Metadata } from 'next';
import { DocPage } from '@/components/docs/page';
import { plain } from '@/lib/doc-text';
import { docIndex, readPage } from '@/lib/server/docs';
import { requestLocale } from '@/lib/server/locale';

export async function generateMetadata(): Promise<Metadata> {
  const { title, intro } = await readPage('index', await requestLocale());
  return { title, description: plain(intro) };
}

export default async function Page() {
  const locale = await requestLocale();
  return <DocPage id="index" doc={await readPage('index', locale)} cards={(await docIndex(locale)).slice(1)} />;
}
