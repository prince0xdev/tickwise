import { Password } from '@/components/screens/account-pages';
import { titled } from '@/lib/server/locale';

// The link received by email contains a token: it must not leak to another site.
export const generateMetadata = titled('Mot de passe', { referrer: 'no-referrer' as const, robots: { index: false } });
export default async function Page({ searchParams }: { searchParams: Promise<{ jeton?: string | string[] }> }) {
  const { jeton } = await searchParams;
  return <Password token={typeof jeton === 'string' ? jeton : null} />;
}
