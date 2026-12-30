import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DocPage } from '@/components/docs/page';
import { ApiRoutes } from '@/components/docs/routes';
import { DOC_PAGES } from '@/lib/docs-nav';
import { plain } from '@/lib/doc-text';
import { isLive, liveActivity } from '@/lib/live';
import { apiRoutes, lastChange, readPage } from '@/lib/server/docs';
import { requestLocale } from '@/lib/server/locale';

type Props = { params: Promise<{ page: string }> };
/** Only the pages of the menu: an address never chooses a file by itself. */
async function open(params: Props['params']) {
  const { page } = await params;
  if (page === 'index' || !DOC_PAGES.some((known) => known.id === page)) notFound();
  return { id: page, doc: await readPage(page, await requestLocale()) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { title, intro } = (await open(params)).doc;
  return { title, description: plain(intro) };
}

export default async function Page({ params }: Props) {
  const { id, doc } = await open(params);
  const progress = id === 'roadmap' ? { day: await lastChange(), activity: isLive() ? await liveActivity() : null } : undefined;
  return <DocPage key={id} id={id} doc={doc} progress={progress}>{id === 'api-reference' && <ApiRoutes groups={apiRoutes()} />}</DocPage>;
}
