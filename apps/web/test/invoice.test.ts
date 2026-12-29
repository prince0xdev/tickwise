import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { invoiceLine, invoicePdf, needsFonts, type Invoice, unprintable, unprintableIn } from '@tickwise/core';
import { PdfFont } from '../../../packages/core/src/pdf-font';

const read = (name: string) => new Uint8Array(readFileSync(new URL(`../../../packages/core/fonts/arimo-${name}.ttf`, import.meta.url)));
const fonts = { regular: read('regular'), bold: read('bold') };
const issuer = { name: 'Zoë Müller', email: 'zoe@example.test' };
const invoice = {
  id: 'x', number: '2026-001', status: 'issued', client_name: 'Łukasz Żak', client_address: 'Αθήνα\nКиїв', currency: 'EUR', from: '2026-12-01', to: '2026-12-31',
  issued_at: null, due_at: null, tax_rate: 0, subtotal: '45.00', tax: '0.00', total: '45.00', lines: [invoiceLine('Přehled', 3600, '45')],
} as unknown as Invoice;
const latin1 = (bytes: Uint8Array) => Buffer.from(bytes).toString('latin1');

describe('names on an invoice', () => {
  it('loads the fonts only when a name needs them', () => {
    expect(needsFonts(invoice, issuer)).toBe(true);
    expect(needsFonts({ ...invoice, client_name: 'Café — Œuvre', client_address: null, lines: [] }, issuer)).toBe(false);
    expect(needsFonts({ ...invoice, client_name: 'Cafe\u0301', client_address: null, lines: [] }, issuer)).toBe(false);
  });
  it('says which characters can’t be printed', () => {
    expect(unprintable('Łukasz Αθήνα Київ Nguyễn')).toEqual([]);
    expect(unprintable('日本 日 🚀')).toEqual(['日', '本', '🚀']);
    expect(unprintableIn({ ...invoice, lines: [invoiceLine('東 plan', 3600, '45')] }, issuer)).toEqual(['東']);
  });
  it('announces exactly what the fonts lack', () => {
    for (const bytes of [fonts.regular, fonts.bold]) {
      const font = new PdfFont(bytes, 'Arimo');
      for (let code = 0x20; code < 0x3000; code += 1) {
        const char = String.fromCharCode(code);
        if (/[\p{Cc}\p{Cf}\p{Zs}\s]/u.test(char) || char.normalize('NFC') !== char) continue;
        if ((unprintable(char).length === 0) !== (font.glyph(code) !== 0)) throw new Error(`U+${code.toString(16)}`);
      }
    }
  });
  it('embeds both fonts, keeps the text copyable and the offsets right', () => {
    const file = latin1(invoicePdf(invoice, issuer, fonts));
    expect(file.match(/\/FontFile2/g)).toHaveLength(2);
    const glyph = new PdfFont(fonts.bold, 'x').glyph(0x141).toString(16).padStart(4, '0');
    expect(file).toContain(`<${glyph}> <0141>`);
    const offsets = [...file.slice(file.lastIndexOf('xref\n0')).matchAll(/^(\d{10}) 00000 n/gm)].map((match) => Number(match[1]));
    expect(offsets).toHaveLength(14);
    offsets.forEach((offset, index) => expect(file.startsWith(`${index + 1} 0 obj\n`, offset)).toBe(true));
  });
});
