import { Home } from '@/components/screens/home';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Home');
export default function Page() { return <Home />; }
