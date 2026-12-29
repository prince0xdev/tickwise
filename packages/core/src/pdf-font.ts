/** Reads a TrueType font and embeds it in a PDF, so names outside Western Europe can be printed and copied. */

/** The two fonts in `packages/core/fonts`: only loaded when an invoice needs them. */
export interface InvoiceFonts { regular: Uint8Array; bold: Uint8Array }

/** What these fonts can draw, as code point ranges. A test compares it with the files. */
const COVERED: readonly (readonly [number, number])[] = [
  [0x20, 0x7e], [0xa0, 0x24f], [0x370, 0x377], [0x37a, 0x37f], [0x384, 0x38a], [0x38c, 0x38c], [0x38e, 0x3a1], [0x3a3, 0x52f], [0x1e00, 0x1eff],
  [0x2010, 0x2026], [0x2030, 0x2030], [0x2039, 0x203a], [0x20a0, 0x20be], [0x2116, 0x2116], [0x2122, 0x2122],
];

/** One form per letter, plain spaces, and no invisible marks. */
export const cleanText = (text: string) => text.normalize('NFC').replace(/[\s\p{Zs}\p{Cc}]/gu, ' ').replace(/[\p{Cf}\ufe0f]/gu, '');

/** The characters an invoice can't show, once each. Tell the person before they send it. */
export function unprintable(text: string): string[] {
  return [...new Set(cleanText(text))].filter((char) => { const code = char.codePointAt(0)!; return !COVERED.some(([first, last]) => code >= first && code <= last); });
}

const hex = (value: number) => value.toString(16).padStart(4, '0');
const latin1 = (bytes: Uint8Array) => { let out = ''; for (let at = 0; at < bytes.length; at += 8192) out += String.fromCharCode(...bytes.subarray(at, at + 8192)); return out; };

export class PdfFont {
  readonly #bytes: Uint8Array;
  readonly #view: DataView;
  readonly #tables = new Map<string, number>();
  readonly #name: string;
  readonly #used = new Map<number, string>();
  readonly #scale: number;
  readonly #widths: number;

  constructor(bytes: Uint8Array, name: string) {
    this.#bytes = bytes;
    this.#name = name;
    this.#view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let index = 0, at = 12; index < this.#view.getUint16(4); index += 1, at += 16) this.#tables.set(latin1(bytes.subarray(at, at + 4)), this.#view.getUint32(at + 8));
    this.#scale = 1000 / this.#view.getUint16(this.#at('head') + 18);
    this.#widths = this.#view.getUint16(this.#at('hhea') + 34);
  }

  #at(table: string): number {
    const at = this.#tables.get(table);
    if (at === undefined) throw new Error(`The font has no ${table} table.`);
    return at;
  }

  /** Glyph of a character, from the font's table for Windows (format 4). 0 when it has none. */
  glyph(code: number): number {
    const view = this.#view, cmap = this.#at('cmap');
    let table = 0;
    for (let index = 0; index < view.getUint16(cmap + 2); index += 1) {
      const at = cmap + view.getUint32(cmap + 8 + index * 8);
      if (view.getUint16(at) === 4) table = at;
    }
    if (!table || code > 0xffff) return 0;
    const size = view.getUint16(table + 6), ends = table + 14, starts = ends + size + 2, deltas = starts + size, offsets = deltas + size;
    for (let at = 0; at < size; at += 2) {
      if (view.getUint16(ends + at) < code) continue;
      const start = view.getUint16(starts + at), delta = view.getUint16(deltas + at), offset = view.getUint16(offsets + at);
      if (start > code) return 0;
      if (!offset) return (code + delta) & 0xffff;
      const glyph = view.getUint16(offsets + at + offset + (code - start) * 2);
      return glyph ? (glyph + delta) & 0xffff : 0;
    }
    return 0;
  }

  #advance(glyph: number): number { return this.#view.getUint16(this.#at('hmtx') + Math.min(glyph, this.#widths - 1) * 4) * this.#scale; }
  #glyphOf(char: string): number { return this.glyph(char.codePointAt(0)!) || this.glyph(0x3f); }

  width(text: string, size: number): number { return [...cleanText(text)].reduce((sum, char) => sum + this.#advance(this.#glyphOf(char)), 0) * size / 1000; }

  /** The text as glyph numbers, ready for the `Tj` operator. */
  write(text: string): string {
    return `<${[...cleanText(text)].map((char) => { const glyph = this.#glyphOf(char); if (!this.#used.has(glyph)) this.#used.set(glyph, this.glyph(char.codePointAt(0)!) ? char : '?'); return hex(glyph); }).join('')}>`;
  }

  /** The five objects of this font, numbered from `first`. Call it once all the text is written. */
  objects(first: number): string[] {
    const view = this.#view, head = this.#at('head'), hhea = this.#at('hhea'), units = (at: number) => Math.round(view.getInt16(at) * this.#scale);
    const used = [...this.#used].sort(([a], [b]) => a - b);
    const blocks: string[] = [];
    // The format allows 100 characters per block. This table is what makes the text copyable.
    for (let at = 0; at < used.length; at += 100) { const block = used.slice(at, at + 100); blocks.push(`${block.length} beginbfchar\n${block.map(([glyph, char]) => `<${hex(glyph)}> <${hex(char.charCodeAt(0))}>`).join('\n')}\nendbfchar`); }
    const map = `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <ffff>\nendcodespacerange\n${blocks.join('\n')}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`;
    const file = latin1(this.#bytes);
    return [
      `<< /Type /Font /Subtype /Type0 /BaseFont /${this.#name} /Encoding /Identity-H /DescendantFonts [${first + 1} 0 R] /ToUnicode ${first + 4} 0 R >>`,
      `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${this.#name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /CIDToGIDMap /Identity /FontDescriptor ${first + 2} 0 R /DW 556 /W [${used.map(([glyph]) => `${glyph} [${Math.round(this.#advance(glyph))}]`).join(' ')}] >>`,
      `<< /Type /FontDescriptor /FontName /${this.#name} /Flags 32 /FontBBox [${[36, 38, 40, 42].map((at) => units(head + at)).join(' ')}] /ItalicAngle 0 /Ascent ${units(hhea + 4)} /Descent ${units(hhea + 6)} /CapHeight 716 /StemV ${this.#name.endsWith('Bold') ? 140 : 80} /FontFile2 ${first + 3} 0 R >>`,
      `<< /Length ${file.length} /Length1 ${file.length} >>\nstream\n${file}\nendstream`,
      `<< /Length ${map.length} >>\nstream\n${map}\nendstream`,
    ];
  }
}
