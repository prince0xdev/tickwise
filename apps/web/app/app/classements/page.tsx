import { Rankings } from '@/components/screens/rankings';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Classements');
export default function Page() { return <Rankings />; }
