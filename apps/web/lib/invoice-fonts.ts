import type { InvoiceFonts } from '@tickwise/core';

const read = async (url: URL) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(response.statusText);
  return new Uint8Array(await response.arrayBuffer());
};

/** Downloaded with the first invoice that needs them, never before. */
export async function invoiceFonts(): Promise<InvoiceFonts> {
  const [regular, bold] = await Promise.all([
    read(new URL('../../../packages/core/fonts/arimo-regular.ttf', import.meta.url)),
    read(new URL('../../../packages/core/fonts/arimo-bold.ttf', import.meta.url)),
  ]);
  return { regular, bold };
}
