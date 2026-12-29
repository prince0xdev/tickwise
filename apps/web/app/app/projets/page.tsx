import { Projects } from '@/components/screens/projects';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Projets');
export default function Page() { return <Projects />; }
