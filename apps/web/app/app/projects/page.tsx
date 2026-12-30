import { Projects } from '@/components/screens/projects';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Projects');
export default function Page() { return <Projects />; }
