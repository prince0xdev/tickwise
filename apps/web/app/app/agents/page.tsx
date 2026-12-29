import { Agents } from '@/components/screens/agents';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Agents');
export default function Page() { return <Agents />; }
