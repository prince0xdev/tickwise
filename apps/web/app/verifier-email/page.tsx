import { VerifyEmail } from '@/components/screens/account-pages';

// Le lien reçu par email contient un jeton : il ne doit pas partir vers un autre site.
export const metadata = { title: 'Vérifier l’email', referrer: 'no-referrer' as const, robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ jeton?: string | string[] }> }) {
  const { jeton } = await searchParams;
  return <VerifyEmail token={typeof jeton === 'string' ? jeton : null} />;
}
