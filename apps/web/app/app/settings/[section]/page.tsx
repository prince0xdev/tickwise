import { notFound } from 'next/navigation';
import { SettingsScreen } from '@/components/screens/settings';
import { titled } from '@/lib/server/locale';
import { SETTINGS } from '@/lib/settings-nav';

type Props = { params: Promise<{ section: string }> };
export async function generateMetadata({ params }: Props) { const { section } = await params; const label = SETTINGS.find((item) => item.id === section)?.label; return label ? titled(label)() : titled('Settings')(); }
export default async function Page({ params }: Props) {
  const { section } = await params;
  if (!SETTINGS.some((item) => item.id === section)) notFound();
  return <SettingsScreen section={section} />;
}
