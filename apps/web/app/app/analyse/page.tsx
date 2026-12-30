import { Explore } from '@/components/screens/explore';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Analysis');
export default function Page() { return <Explore />; }
