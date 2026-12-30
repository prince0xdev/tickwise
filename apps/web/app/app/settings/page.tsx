import { SettingsScreen } from '@/components/screens/settings';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Settings');
export default function Page() { return <SettingsScreen />; }
