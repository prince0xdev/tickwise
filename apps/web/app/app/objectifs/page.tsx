import { Goals } from '@/components/screens/goals';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Objectifs');
export default function Page() { return <Goals />; }
