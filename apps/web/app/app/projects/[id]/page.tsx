import { ProjectDetail } from '@/components/screens/project';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Project');
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProjectDetail key={id} id={id} />;
}
