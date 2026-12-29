import { Assistant } from '@/components/screens/assistant';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Assistant');
export default function Page() { return <Assistant />; }
