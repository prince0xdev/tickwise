import { Login } from '@/components/screens/access';
import { safeReturn } from '@/lib/view';

export const metadata = { title: 'Connexion' };
export default async function Page({ searchParams }: { searchParams: Promise<{ retour?: string | string[] }> }) {
  const { retour } = await searchParams;
  return <Login next={safeReturn(typeof retour === 'string' ? retour : null)} />;
}
