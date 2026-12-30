import { Device, type DeviceTool } from '@/components/screens/access';
import { titled } from '@/lib/server/locale';

type Props = { searchParams: Promise<{ code?: string | string[]; for?: string | string[] }> };
const toolOf = (value: unknown): DeviceTool => (value === 'browser' || value === 'neovim' ? value : 'vscode');
export const generateMetadata = async ({ searchParams }: Props) => { const tool = toolOf((await searchParams).for); return titled(tool === 'browser' ? 'Connect this browser' : tool === 'neovim' ? 'Connect Neovim' : 'Connect VS Code')(); };
export default async function Page({ searchParams }: Props) {
  const { code, for: tool } = await searchParams;
  return <Device code={typeof code === 'string' ? code.slice(0, 32) : ''} tool={toolOf(tool)} />;
}
