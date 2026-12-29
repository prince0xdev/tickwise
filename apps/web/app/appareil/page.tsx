import { Device } from '@/components/screens/access';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Connecter VS Code');
export default async function Page({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  const { code } = await searchParams;
  return <Device code={typeof code === 'string' ? code.slice(0, 32) : ''} />;
}
