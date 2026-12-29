import { Device, type DeviceTool } from '@/components/screens/access';
import { titled } from '@/lib/server/locale';

type Props = { searchParams: Promise<{ code?: string | string[]; pour?: string | string[] }> };
const toolOf = (pour: unknown): DeviceTool => (pour === 'navigateur' || pour === 'neovim' ? pour : 'vscode');
export const generateMetadata = async ({ searchParams }: Props) => { const tool = toolOf((await searchParams).pour); return titled(tool === 'navigateur' ? 'Connecter ce navigateur' : tool === 'neovim' ? 'Connecter Neovim' : 'Connecter VS Code')(); };
export default async function Page({ searchParams }: Props) {
  const { code, pour } = await searchParams;
  return <Device code={typeof code === 'string' ? code.slice(0, 32) : ''} tool={toolOf(pour)} />;
}
