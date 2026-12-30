import { InvoiceDetail } from '@/components/screens/invoices';
import { titled } from '@/lib/server/locale';

export const generateMetadata = titled('Invoice');
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <InvoiceDetail key={id} id={id} />;
}
