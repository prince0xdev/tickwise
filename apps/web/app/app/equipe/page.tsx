import { TeamScreen } from '@/components/screens/team';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Équipe');
export default function Page() { return <TeamScreen />; }
