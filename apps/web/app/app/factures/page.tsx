import { Invoices } from '@/components/screens/invoices';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Factures');
export default function Page() { return <Invoices />; }
