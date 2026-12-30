import { Goals } from '@/components/screens/goals';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Goals');
export default function Page() { return <Goals />; }
