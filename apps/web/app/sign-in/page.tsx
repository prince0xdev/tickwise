import { Login } from '@/components/screens/access';
import { demoAccount } from '@/lib/server/config';
import { safeReturn } from '@/lib/view';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Sign in');
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  return <Login account={demoAccount()} next={safeReturn(typeof next === 'string' ? next : null)} />;
}
