import 'server-only';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Locale } from '@tickwise/core';
import { type Block, type Heading, plain, readDoc, readRootFile } from '@/lib/doc-text';
import { isLive, liveFile } from '@/lib/live';
import { type ApiGroup, DOC_PAGES, ROOT_FILES } from '@/lib/docs-nav';

const read = (path: string) => readFileSync(join(/* turbopackIgnore: true */ process.cwd(), 'content', path), 'utf8');
export interface Doc { locale: Locale; title: string; intro: string; blocks: Block[]; live: boolean }
export interface DocEntry { href: string; title: string; intro: string; sections: { id: string; title: string; text: string }[] }

/** The page, then the file from the root of the repository that completes it: the one of this version, or GitHub's if the host asked for it. */
async function load(id: string, locale: Locale): Promise<{ blocks: Block[]; live: boolean }> {
  const page = readDoc(read(`docs/${locale}/${id}.md`)), file = ROOT_FILES[id]?.[locale];
  if (!file) return { blocks: page, live: false };
  const recent = isLive() ? await liveFile(file) : null;
  if (recent) try { return { blocks: [...page, ...readRootFile(recent)], live: true }; } catch { /* A file we can't read: ours is still good. */ }
  return { blocks: [...page, ...readRootFile(readFileSync(join(/* turbopackIgnore: true */ process.cwd(), '../..', file), 'utf8'))], live: false };
}

const isHeading = (block: Block): block is Heading => block.kind === 'heading';
const kept = new Map<string, Doc>();
/** A page in the person's language. The anchors are always the English ones, so a link works in both. */
export async function readPage(id: string, locale: Locale): Promise<Doc> {
  const key = `${locale}/${id}`, known = kept.get(key);
  if (known && process.env.NODE_ENV === 'production') return known;
  const { blocks, live } = await load(id, locale);
  if (locale !== 'en') {
    const english = (await load(id, 'en')).blocks.filter(isHeading);
    blocks.filter(isHeading).forEach((block, index) => { block.id = english[index]?.id ?? block.id; });
  }
  const [title, intro, ...rest] = blocks;
  if (title?.kind !== 'title' || intro?.kind !== 'text') throw new Error(`${key}: a page starts with its title, then a sentence.`);
  const doc = { locale, title: title.text, intro: intro.text, blocks: rest, live };
  if (!isLive() || !ROOT_FILES[id]) kept.set(key, doc);
  return doc;
}

const words = (block: Block) => {
  if (block.kind === 'list') return block.items.join(' ');
  if (block.kind === 'table') return [block.head, ...block.rows].flat().join(' ');
  return block.kind === 'image' ? block.alt : block.text;
};

/** Every page and its sections: the menu, the cards and the search. */
export function docIndex(locale: Locale): Promise<DocEntry[]> {
  return Promise.all(DOC_PAGES.map(async ({ id, href }) => {
    const { title, intro, blocks } = await readPage(id, locale), sections: DocEntry['sections'] = [];
    for (const block of blocks) {
      if (block.kind === 'heading') sections.push({ id: block.id, title: plain(block.text), text: '' });
      else if (sections.length) sections.at(-1)!.text += ` ${plain(words(block))}`;
    }
    return { href, title, intro: plain(intro), sections };
  }));
}

/** The day of the latest line of the changelog, as it is written there. */
export const lastChange = async () => {
  const day = (await readPage('whats-new', 'en')).blocks.find((block) => isHeading(block) && block.level === 3);
  const date = day?.kind === 'heading' ? new Date(`${day.text} 12:00 UTC`) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : null;
};

/** Written by `pnpm docs:api` from the contract. */
export const apiRoutes = () => JSON.parse(read('api.json')) as ApiGroup[];
