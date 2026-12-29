import { Device } from '@/components/screens/access';

export const metadata = { title: 'Connecter VS Code' };
export default async function Page({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  const { code } = await searchParams;
  return <Device code={typeof code === 'string' ? code.slice(0, 32) : ''} />;
}
