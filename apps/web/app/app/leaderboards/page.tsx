import { Rankings } from '@/components/screens/rankings';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Leaderboards');
export default function Page() { return <Rankings />; }
