import { Login } from '@/components/screens/access';
import { demoAccount } from '@/lib/server/config';
import { safeReturn } from '@/lib/view';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Connexion');
export default async function Page({ searchParams }: { searchParams: Promise<{ retour?: string | string[] }> }) {
  const { retour } = await searchParams;
  return <Login account={demoAccount()} next={safeReturn(typeof retour === 'string' ? retour : null)} />;
}
