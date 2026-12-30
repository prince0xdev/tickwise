import { Login } from '@/components/screens/access';
import { demoAccount } from '@/lib/server/config';
import { GITHUB_PROBLEMS, safeReturn } from '@/lib/view';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Sign in');
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[]; error?: string | string[] }> }) {
  const { next, error } = await searchParams;
  return <Login problem={GITHUB_PROBLEMS.find((item) => item === error) ?? null} account={demoAccount()} next={safeReturn(typeof next === 'string' ? next : null)} />;
}
