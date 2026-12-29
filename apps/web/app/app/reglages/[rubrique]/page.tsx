import { notFound } from 'next/navigation';
import { SettingsScreen } from '@/components/screens/settings';
import { SETTINGS } from '@/lib/settings-nav';

type Props = { params: Promise<{ rubrique: string }> };
export async function generateMetadata({ params }: Props) { const { rubrique } = await params; return { title: SETTINGS.find((item) => item.id === rubrique)?.label ?? 'Réglages' }; }
export default async function Page({ params }: Props) {
  const { rubrique } = await params;
  if (!SETTINGS.some((item) => item.id === rubrique)) notFound();
  return <SettingsScreen section={rubrique} />;
}
