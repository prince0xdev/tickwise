import { Consent } from '@/components/screens/consent';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Allow an app');
export default async function Page({ searchParams }: { searchParams: Promise<{ request?: string | string[] }> }) {
  const { request } = await searchParams;
  return <Consent id={typeof request === 'string' && /^[0-9a-f-]{36}$/i.test(request) ? request : null} />;
}
