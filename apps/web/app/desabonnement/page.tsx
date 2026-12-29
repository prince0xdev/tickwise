import { Unsubscribe } from '@/components/screens/account-pages';
import { titled } from '@/lib/server/locale';

// Le lien reçu par email contient un jeton : il ne doit pas partir vers un autre site.
export const generateMetadata = titled('Rapports par email', { referrer: 'no-referrer' as const, robots: { index: false } });
export default async function Page({ searchParams }: { searchParams: Promise<{ jeton?: string | string[] }> }) {
  const { jeton } = await searchParams;
  return <Unsubscribe token={typeof jeton === 'string' ? jeton : null} />;
}
