import { VerifyEmail } from '@/components/screens/account-pages';
import { titled } from '@/lib/server/locale';

// The link received by email contains a token: it must not leak to another site.
export const generateMetadata = titled('Vérifier l’email', { referrer: 'no-referrer' as const, robots: { index: false } });
export default async function Page({ searchParams }: { searchParams: Promise<{ jeton?: string | string[] }> }) {
  const { jeton } = await searchParams;
  return <VerifyEmail token={typeof jeton === 'string' ? jeton : null} />;
}
