import { Unsubscribe } from '@/components/screens/account-pages';
import { titled } from '@/lib/server/locale';

// The link received by email contains a token: it must not leak to another site.
export const generateMetadata = titled('Email reports', { referrer: 'no-referrer' as const, robots: { index: false } });
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  return <Unsubscribe token={typeof token === 'string' ? token : null} />;
}
