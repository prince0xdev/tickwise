/** Calcul et mise en page d'une facture. Tout passe par des centimes entiers. */
import { localeTag, words, t } from './locale.ts';
import { cleanText, type InvoiceFonts, PdfFont, unprintable } from './pdf-font.ts';
import type { Invoice, InvoiceLine } from './types.ts';

const DECIMAL = /^\d+(\.\d{1,2})?$/;
export const isAmount = (value: string) => DECIMAL.test(value);
export const toCents = (value: string) => { const [units = '0', cents = ''] = value.split('.'); return Number(units) * 100 + Number(cents.padEnd(2, '0')); };
export const fromCents = (cents: number) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;

/** Une ligne : les heures sont arrondies au centième avant d'être facturées, pour que le calcul se refasse à la main. */
export function invoiceLine(description: string, seconds: number, rate: string, projectId: string | null = null): InvoiceLine {
  const hundredths = Math.round(seconds / 36);
  return { description, project_id: projectId, hours: hundredths / 100, rate: fromCents(toCents(rate)), amount: fromCents(Math.round((hundredths * toCents(rate)) / 100)) };
}

export function invoiceTotals(lines: readonly InvoiceLine[], taxRate: number): Pick<Invoice, 'subtotal' | 'tax' | 'total'> {
  const subtotal = lines.reduce((sum, line) => sum + toCents(line.amount), 0);
  const tax = Math.round((subtotal * taxRate) / 100);
  return { subtotal: fromCents(subtotal), tax: fromCents(tax), total: fromCents(subtotal + tax) };
}

export function formatMoney(value: string, currency: string): string {
  try { return new Intl.NumberFormat(localeTag(), { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).format(Number(value)); } catch { return `${value} ${currency}`; }
}

// Une police standard de PDF ne connaît que ces caractères hors ASCII.
const WINDOWS_1252: Record<string, number> = { '€': 0x80, '’': 0x92, '‘': 0x91, '“': 0x93, '”': 0x94, '–': 0x96, '—': 0x97, '…': 0x85, 'œ': 0x9c, 'Œ': 0x8c };
function encode(text: string): string {
  let out = '';
  for (const char of cleanText(text)) {
    const code = WINDOWS_1252[char] ?? char.codePointAt(0)!;
    if (char === '(' || char === ')' || char === '\\') out += `\\${char}`;
    else if (code < 127) out += char;
    else out += code < 256 ? `\\${code.toString(8).padStart(3, '0')}` : '?';
  }
  return out;
}

const isWestern = (text: string) => [...cleanText(text)].every((char) => { const code = char.codePointAt(0)!; return code < 256 || char in WINDOWS_1252; });
const writtenBy = (invoice: Invoice, issuer: { name: string; email: string }) => [issuer.name, issuer.email, invoice.client_name, invoice.client_address ?? '', formatMoney('0', invoice.currency), ...invoice.lines.map((line) => line.description)].join(' ');

/** Vrai si un nom sort de l'Europe de l'Ouest : il faut alors charger les polices avant d'écrire le PDF. */
export const needsFonts = (invoice: Invoice, issuer: { name: string; email: string }) => !isWestern(writtenBy(invoice, issuer));
/** Les caractères de cette facture que le PDF remplace par « ? ». */
export const unprintableIn = (invoice: Invoice, issuer: { name: string; email: string }) => unprintable(writtenBy(invoice, issuer));

/** Largeur approchée d'un chiffre Helvetica : assez précis pour aligner des montants à droite. */
const widthOf = (text: string, size: number) => [...text].reduce((sum, char) => sum + (/[\d€$]/.test(char) ? 0.556 : /[\s.,:]/.test(char) ? 0.278 : /[A-Z]/.test(char) ? 0.68 : 0.5), 0) * size;
const day = (value: string) => value.slice(0, 10).split('-').reverse().join('/');
const STATUS = words({ draft: 'Brouillon', issued: 'Émise', paid: 'Payée', void: 'Annulée' });

/** Écrit un vrai PDF, sans bibliothèque. Les longues factures continuent sur d'autres pages. Sans `fonts`, seuls les caractères d'Europe de l'Ouest s'affichent. */
export function invoicePdf(invoice: Invoice, issuer: { name: string; email: string }, fonts?: InvoiceFonts): Uint8Array<ArrayBuffer> {
  const own = fonts && { F1: new PdfFont(fonts.regular, 'Arimo'), F2: new PdfFont(fonts.bold, 'Arimo-Bold') };
  const money = (value: string) => formatMoney(value, invoice.currency);
  const pages: string[] = [];
  let ops: string[] = [];
  const text = (x: number, y: number, value: string, size = 10, bold = false) => ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x.toFixed(1)} ${y} Td ${own ? own[bold ? 'F2' : 'F1'].write(value) : `(${encode(value)})`} Tj ET`);
  const right = (x: number, y: number, value: string, size = 10, bold = false) => text(x - (own ? own[bold ? 'F2' : 'F1'].width(value, size) : widthOf(value, size)), y, value, size, bold);
  const rule = (y: number, width = 0.6) => ops.push(`${width} w 0.8 G 56 ${y} m 539 ${y} l S`);
  const head = (y: number) => { text(56, y, t('Description'), 9, true); right(350, y, t('Heures'), 9, true); right(440, y, t('Taux'), 9, true); right(539, y, t('Montant'), 9, true); rule(y - 8, 1.2); };

  // Une règle orange graduée en haut : la signature de Tickwise.
  ops.push('1 0.353 0.122 rg 56 786 483 14 re f 0 g');
  for (let x = 66; x < 539; x += 10.06) ops.push(`0.8 w 0 G ${x.toFixed(1)} 800 m ${x.toFixed(1)} ${Math.round((x - 56) / 10.06) % 4 ? 795 : 790} l S`);
  text(56, 742, t('Facture {0}', invoice.number ?? t('(brouillon)')), 22, true);
  text(56, 722, STATUS[invoice.status], 10);
  text(56, 690, t('De'), 9); text(56, 675, issuer.name, 11, true); text(56, 660, issuer.email);
  text(310, 690, t('Pour'), 9); text(310, 675, invoice.client_name, 11, true);
  (invoice.client_address ?? '').split('\n').slice(0, 3).forEach((line, index) => text(310, 660 - index * 14, line));
  text(56, 610, t('Période : du {0} au {1}', day(invoice.from), day(invoice.to)));
  if (invoice.issued_at) text(56, 595, t('Date : {0}', day(invoice.issued_at)));
  if (invoice.due_at) text(310, 595, t('À payer avant le {0}', day(invoice.due_at)));

  let y = 560;
  head(y);
  invoice.lines.forEach((line) => {
    if (y < 110) { pages.push(ops.join('\n')); ops = []; y = 780; head(y); }
    y -= 26;
    const label = [...line.description].length > 48 ? `${[...line.description].slice(0, 47).join('')}…` : line.description;
    text(56, y, label); right(350, y, line.hours.toLocaleString(localeTag(), { minimumFractionDigits: 2 })); right(440, y, money(line.rate)); right(539, y, money(line.amount));
    rule(y - 9);
  });
  if (y < 190) { pages.push(ops.join('\n')); ops = []; y = 800; }
  right(440, y - 40, t('Sous-total')); right(539, y - 40, money(invoice.subtotal));
  right(440, y - 58, t('Taxe {0} %', invoice.tax_rate.toLocaleString(localeTag()))); right(539, y - 58, money(invoice.tax));
  right(440, y - 84, t('Total'), 14, true); right(539, y - 84, money(invoice.total), 14, true);
  pages.push(ops.join('\n'));

  const faces = own ? [...own.F1.objects(3), ...own.F2.objects(8)] : ['Helvetica', 'Helvetica-Bold'].map((name) => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`);
  const first = 3 + faces.length, second = own ? 8 : 4;
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [${pages.map((_, index) => `${first + index * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`, ...faces];
  for (const [index, page] of pages.entries()) objects.push(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 ${second} 0 R >> >> /Contents ${first + 1 + index * 2} 0 R >>`,
    `<< /Length ${page.length} >>\nstream\n${page}\nendstream`);
  let file = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => { const at = file.length; file += `${index + 1} 0 obj\n${object}\nendobj\n`; return at; });
  const table = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`;
  // Un caractère fait un octet, même dans les polices : les positions du tableau sont justes.
  return Uint8Array.from(file, (char) => char.charCodeAt(0));
}
