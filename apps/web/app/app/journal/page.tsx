import { Journal } from '@/components/screens/journal';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Journal');
export default function Page() { return <Journal />; }
