import { Invoices } from '@/components/screens/invoices';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Invoices');
export default function Page() { return <Invoices />; }
