import { InvoiceDetail } from '@/components/screens/invoices';

export const metadata = { title: 'Facture' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <InvoiceDetail key={id} id={id} />;
}
