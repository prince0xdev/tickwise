import { Register } from '@/components/screens/account-pages';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Create an account');
export default function Page() { return <Register />; }
