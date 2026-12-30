/** The documentation's Markdown, as blocks. Nothing is ever interpreted as HTML. */
export type Block =
  | { kind: 'title' | 'text' | 'note'; text: string }
  | { kind: 'heading'; text: string; id: string; level: 2 | 3 }
  | { kind: 'list'; ordered: boolean; items: string[] }
  | { kind: 'code'; language: string; text: string }
  | { kind: 'table'; head: string[]; rows: string[][] }
  | { kind: 'image'; alt: string; src: string };
export type Heading = Extract<Block, { kind: 'heading' }>;

const ITEM = /^(?:- |\d+\. )/;
const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim());
export const anchor = (text: string) => plain(text).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The words alone, for the search and for the page's description. */
export function plain(text: string): string {
  return text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*|`/g, '');
}

/** Paragraphs, lists, tables, code, notes (`> …`) and images on their own line. A wrapped line joins the one before. */
export function readDoc(source: string): Block[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n'), blocks: Block[] = [];
  for (let at = 0; at < lines.length; at++) {
    const line = lines[at]!;
    if (!line.trim()) continue;
    const fence = /^```(\w*)$/.exec(line), heading = /^(#{1,3}) (.+)$/.exec(line), image = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(line);
    /** The lines that follow, up to an empty one. */
    const rest = () => { const from = at; while (lines[at + 1]?.trim()) at++; return lines.slice(from, at + 1); };
    if (fence) {
      const end = lines.indexOf('```', at + 1);
      if (end < 0) throw new Error(`Code block never closed, line ${at + 1}`);
      blocks.push({ kind: 'code', language: fence[1]!, text: lines.slice(at + 1, end).join('\n') });
      at = end;
    } else if (heading) blocks.push(heading[1] === '#' ? { kind: 'title', text: heading[2]! } : { kind: 'heading', text: heading[2]!, id: anchor(heading[2]!), level: heading[1] === '##' ? 2 : 3 });
    else if (image) blocks.push({ kind: 'image', alt: image[1]!, src: image[2]! });
    else if (line.startsWith('|')) {
      const [head, , ...rows] = rest();
      blocks.push({ kind: 'table', head: cells(head!), rows: rows.map(cells) });
    } else if (ITEM.test(line)) {
      const items: string[] = [];
      for (const next of rest()) if (ITEM.test(next)) items.push(next.replace(ITEM, '')); else items[items.length - 1] += ` ${next.trim()}`;
      blocks.push({ kind: 'list', ordered: !line.startsWith('- '), items });
    } else {
      const text = rest().map((next) => next.replace(/^> ?/, '').trim()).join(' ');
      blocks.push({ kind: line.startsWith('>') ? 'note' : 'text', text });
    }
  }
  return blocks;
}

/** A file from the root of the repository: without its title and introduction, and with links that work from the website. */
export function readRootFile(source: string): Block[] {
  const from = source.search(/^## /m);
  return readDoc(source.slice(Math.max(0, from)).replace(/\]\((?!https?:|\/|#)([^)]+)\)/g, '](https://github.com/prince0xdev/tickwise/blob/main/$1)'));
}

export type Status = 'done' | 'waiting' | 'partial' | 'todo';
const STATUSES: Record<string, Status> = { '🟢': 'done', '🟡': 'waiting', '🟠': 'partial', '⚪': 'todo' };
/** Reads "🟡 Tried on Linux": the roadmap's status, then its note. */
export function readStatus(cell: string): { status: Status; note: string } | null {
  const [mark = '', ...note] = cell.split(' ');
  return STATUSES[mark] ? { status: STATUSES[mark], note: note.join(' ') } : null;
}

export interface Progress { id: string; title: string; statuses: Status[] }
/** What each version of the roadmap holds, and where it is. */
export function roadmapProgress(blocks: readonly Block[]): Progress[] {
  const versions: Progress[] = [];
  for (const block of blocks) {
    if (block.kind === 'heading' && block.level === 2) versions.push({ id: block.id, title: plain(block.text), statuses: [] });
    if (block.kind === 'table') versions.at(-1)?.statuses.push(...block.rows.flatMap((row) => readStatus(row.at(-1)!)?.status ?? []));
  }
  return versions.filter((version) => version.statuses.length);
}
