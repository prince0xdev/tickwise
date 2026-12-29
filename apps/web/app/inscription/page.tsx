import { Register } from '@/components/screens/account-pages';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Créer un compte');
export default function Page() { return <Register />; }
