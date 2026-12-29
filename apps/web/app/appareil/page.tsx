import { Device } from '@/components/screens/access';
import { titled } from '@/lib/server/locale';

type Props = { searchParams: Promise<{ code?: string | string[]; pour?: string | string[] }> };
export const generateMetadata = async ({ searchParams }: Props) => titled((await searchParams).pour === 'navigateur' ? 'Connecter ce navigateur' : 'Connecter VS Code')();
export default async function Page({ searchParams }: Props) {
  const { code, pour } = await searchParams;
  return <Device code={typeof code === 'string' ? code.slice(0, 32) : ''} browser={pour === 'navigateur'} />;
}
