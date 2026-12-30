'use client';

import Link from 'next/link';
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { Button, Table, Tabs } from '@heroui/react';
import { ArrowLeft, ArrowRight, Check, Copy, Info } from 'lucide-react';
import { formatDay, t, words } from '@tickwise/core';
import { type Block, type Heading, plain, readStatus, roadmapProgress, type Status } from '@/lib/doc-text';
import { DOC_PAGES, ROOT_FILES } from '@/lib/docs-nav';
import type { Activity, Change } from '@/lib/live';
import type { Doc, DocEntry } from '@/lib/server/docs';
import { chooseTerminal, currentTerminal, type Fresh, fresh, onTerminal, requestFor, type Terminal, TERMINALS } from '@/lib/terminals';
import { attempt } from '../ui';

const EDIT = 'https://github.com/prince0xdev/tickwise/edit/main/apps/web/content/docs';
const link = 'font-semibold underline decoration-human decoration-2 underline-offset-4 hover:bg-peach';

/** Bold, code and links within a line. */
function Inline({ text }: { text: string }): ReactNode {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/).map((part, index) => {
    if (part.startsWith('**')) return <strong key={index}><Inline text={part.slice(2, -2)} /></strong>;
    if (part.startsWith('`')) return <code key={index} className="rounded-md bg-default px-1.5 py-0.5 font-mono text-[0.86em] [overflow-wrap:anywhere]">{part.slice(1, -1)}</code>;
    const [, label, href] = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part) ?? [];
    if (!href) return <Fragment key={index}>{part}</Fragment>;
    return href.startsWith('/') ? <Link key={index} href={href} className={link}>{label}</Link> : <a key={index} href={href} className={link}>{label}</a>;
  });
}

/** `getText` is asked at the moment of the copy: a request gets a new identifier each time. */
function Code({ text, getText = () => text, wrap = false }: { text: string; getText?: () => string; wrap?: boolean }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <div className="relative rounded-2xl bg-frame pr-14">
      <pre tabIndex={0} aria-label={t('Code')} className={`overflow-x-auto rounded-2xl p-5 pr-2 font-mono text-[0.875rem] leading-relaxed ${wrap ? 'whitespace-pre-wrap [overflow-wrap:anywhere]' : ''}`}><code>{text}</code></pre>
      <Button isIconOnly size="sm" variant="ghost" aria-label={copied ? t('Copied') : t('Copy the code')} onPress={() => attempt(async () => { await navigator.clipboard.writeText(getText()); setCopied(true); })} className="absolute right-3 top-3 bg-frame hover:bg-white">{copied ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}</Button>
    </div>
  );
}

/** One request, in the words of the reader's terminal. */
function Request({ source }: { source: string }) {
  const [terminal, setTerminal] = useState<Terminal>('unix');
  const [values, setValues] = useState<Fresh>({ uuid: '00000000-0000-4000-8000-000000000000', now: 1_800_000_000 });
  useEffect(() => { setTerminal(currentTerminal()); setValues(fresh()); return onTerminal(setTerminal); }, []);
  return (
    <div className="my-6">
      <Tabs selectedKey={terminal} onSelectionChange={(key) => chooseTerminal(key as Terminal)}>
        <Tabs.ListContainer className="mb-2 w-fit max-w-full">
          <Tabs.List aria-label={t('Your terminal')}>{Object.entries(TERMINALS).map(([id, label]) => <Tabs.Tab key={id} id={id} className="whitespace-nowrap">{label}<Tabs.Indicator /></Tabs.Tab>)}</Tabs.List>
        </Tabs.ListContainer>
        {(Object.keys(TERMINALS) as Terminal[]).map((id) => <Tabs.Panel key={id} id={id} className="p-0"><Code wrap text={requestFor(id, source, values)} getText={() => { const next = fresh(); setValues(next); return requestFor(id, source, next); }} /></Tabs.Panel>)}
      </Tabs>
    </div>
  );
}

function Piece({ block }: { block: Block }) {
  if (block.kind === 'heading' && block.level === 3) return <h3 id={block.id} className="mb-3 mt-9 scroll-mt-24 text-lg">{plain(block.text)}</h3>;
  if (block.kind === 'heading') return <h2 id={block.id} className="group mb-4 mt-14 scroll-mt-24 text-[1.625rem] leading-tight"><a href={`#${block.id}`} className="underline-offset-4 hover:underline">{plain(block.text)}</a></h2>;
  if (block.kind === 'code') return block.language === 'http' ? <Request source={block.text} /> : <div className="my-6"><Code text={block.text} /></div>;
  if (block.kind === 'note') return <p className="my-6 flex gap-3 rounded-2xl bg-peach p-5"><Info size={20} aria-hidden="true" className="mt-0.5 shrink-0" /><span className="min-w-0"><Inline text={block.text} /></span></p>;
  // eslint-disable-next-line @next/next/no-img-element
  if (block.kind === 'image') return <img src={block.src} alt={block.alt} loading="lazy" className="my-7 h-auto w-full rounded-2xl border border-border" />;
  if (block.kind === 'list') {
    const List = block.ordered ? 'ol' : 'ul';
    return <List className="my-5 grid gap-2.5">{block.items.map((item, index) => <li key={index} className="flex gap-3.5">{block.ordered ? <span aria-hidden="true" className="w-4 shrink-0 text-right font-bold tabular-nums">{index + 1}</span> : <span aria-hidden="true" className="ml-2 mt-[0.75em] h-0.5 w-2.5 shrink-0 bg-foreground" />}<span className="min-w-0"><Inline text={item} /></span></li>)}</List>;
  }
  if (block.kind === 'table') return (
    <Table variant="secondary" className="plain-table doc-table my-6">
      <Table.Content aria-label={block.head.map(plain).join(', ')} className="max-sm:block">
        <Table.Header className="max-sm:sr-only">{block.head.map((cell, index) => <Table.Column key={index} isRowHeader={index === 0}>{plain(cell)}</Table.Column>)}</Table.Header>
        <Table.Body className="max-sm:block">{block.rows.map((row, at) => <Table.Row key={at} id={at} className="max-sm:grid max-sm:gap-1 max-sm:py-4">{row.map((cell, index) => <Table.Cell key={index} className={`align-top sm:pr-6 ${index ? '' : 'font-semibold'}`}><Cell text={cell} /></Table.Cell>)}</Table.Row>)}</Table.Body>
      </Table.Content>
    </Table>
  );
  return <p className="my-5"><Inline text={block.text} /></p>;
}

const STATUS: Record<Status, string> = words({ done: 'Done', waiting: 'Built, waiting for the API', partial: 'Partial', todo: 'To do' });
const LOOK: Record<Status, string> = { done: 'bg-success', waiting: 'bg-warning', partial: 'bg-warning/35 border-2 border-warning', todo: 'border-2 border-[#8b8d83]' };

/** A cell of a table. The roadmap's marks become a shape and a word. */
function Cell({ text }: { text: string }) {
  const read = readStatus(text);
  if (!read) return <Inline text={text} />;
  const label = STATUS[read.status], note = read.note.replace(/'/g, '’') === label ? '' : read.note;
  return <span className="flex gap-2.5"><span aria-hidden="true" className={`mt-[0.35em] size-3.5 shrink-0 rounded-[3px] ${LOOK[read.status]}`} /><span className="min-w-0"><span className="font-semibold">{label}</span>{note && <span className="block text-muted"><Inline text={note} /></span>}</span></span>;
}

export interface ProgressInfo { day: string | null; activity: Activity | null }
const KINDS = Object.keys(STATUS) as Status[];

/** Each version of the roadmap on a ruler, one mark per feature, then what moves on GitHub. */
function Roadmap({ doc, progress: { day, activity } }: { doc: Doc; progress: ProgressInfo }) {
  const versions = roadmapProgress(doc.blocks), all = versions.flatMap(({ statuses }) => statuses);
  const count = (statuses: Status[], status: Status) => statuses.filter((item) => item === status).length;
  return (
    <>
      <p className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-1 text-base">
        {day && <span>{t('Last change:')} <strong>{formatDay(day, { day: 'numeric', month: 'long', year: 'numeric' })}</strong></span>}
        {doc.live ? <span className="font-semibold">{t('Read live from GitHub')}</span> : <a href={`https://github.com/prince0xdev/tickwise/blob/main/${ROOT_FILES.roadmap![doc.locale]}`} className={link}>{t('See the latest on GitHub')}</a>}
      </p>
      <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-4">
        {KINDS.map((status) => <div key={status} className="flex flex-col-reverse justify-end"><dt className="mt-1.5 flex items-start gap-2 text-base leading-snug"><span aria-hidden="true" className={`mt-[0.2em] size-3.5 shrink-0 rounded-[3px] ${LOOK[status]}`} />{STATUS[status]}</dt><dd className="text-5xl font-extrabold leading-none tracking-[-0.045em]">{count(all, status)}</dd></div>)}
      </dl>
      <ul className="mt-8 grid gap-7 rounded-2xl bg-frame p-5 sm:p-7">
        {versions.map(({ id, title, statuses }) => (
          <li key={id}>
            <a href={`#${id}`} className="text-lg font-bold underline-offset-4 hover:underline">{title}</a>
            <span aria-hidden="true" className="mt-2.5 flex gap-1">{KINDS.flatMap((status) => statuses.filter((item) => item === status)).map((status, index) => <span key={index} className={`h-6 max-w-10 flex-1 rounded-[3px] ${LOOK[status]}`} />)}</span>
            <span className="mt-2 block text-base text-foreground/75">{KINDS.filter((status) => count(statuses, status)).map((status, index) => <Fragment key={status}>{index > 0 && ', '}<span className="whitespace-nowrap">{t('{0}: {1}', STATUS[status], count(statuses, status))}</span></Fragment>)}</span>
          </li>
        ))}
      </ul>
      {activity && (activity.open.length > 0 || activity.merged.length > 0) && <div className="mt-10 grid gap-10 sm:grid-cols-2"><Changes title={t('Being worked on')} changes={activity.open} empty={t('No pull request is open.')} /><Changes title={t('Just merged')} changes={activity.merged} empty={t('Nothing lately.')} /></div>}
    </>
  );
}

function Changes({ title, changes, empty }: { title: string; changes: Change[]; empty: string }) {
  return (
    <section className="min-w-0">
      <h2 className="text-xl">{title}</h2>
      {changes.length ? <ul className="mt-3 divide-y divide-border">{changes.map((change) => <li key={change.number} className="py-3"><a href={change.url} lang="en" className="font-semibold leading-snug underline-offset-4 [overflow-wrap:anywhere] hover:underline">{change.title}</a><span className="mt-0.5 block text-[0.9375rem] text-muted">{t('{0}, by {1}', formatDay(change.date.slice(0, 10), { day: 'numeric', month: 'long' }), change.author)}</span></li>)}</ul> : <p className="mt-3 text-muted">{empty}</p>}
    </section>
  );
}

/** The page's sections on a ruler: a long tick marks where you are. */
function Ruler({ sections }: { sections: Heading[] }) {
  const [current, setCurrent] = useState('');
  useEffect(() => {
    const follow = () => {
      const above = sections.filter(({ id }) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < 160);
      const atEnd = scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 8;
      setCurrent((atEnd ? sections : above).at(-1)?.id ?? '');
    };
    follow();
    addEventListener('scroll', follow, { passive: true });
    return () => removeEventListener('scroll', follow);
  }, [sections]);
  return (
    <nav aria-label={t('On this page')} className="sticky top-28">
      <p className="mb-3 text-sm font-medium text-muted">{t('On this page')}</p>
      <ul>
        {sections.map(({ id, text }) => {
          const here = current === id;
          return <li key={id}><a href={`#${id}`} aria-current={here ? 'location' : undefined} className={`grid grid-cols-[1.75rem_1fr] items-start gap-3 py-1.5 text-[0.9375rem] leading-snug ${here ? 'font-semibold' : 'text-muted hover:text-foreground'}`}><span aria-hidden="true" className={`mt-[0.6em] h-0.5 bg-foreground transition-[width] duration-300 ${here ? 'w-7' : 'w-3 opacity-40'}`} />{plain(text)}</a></li>;
        })}
      </ul>
    </nav>
  );
}

export function DocPage({ id, doc, cards, progress, children }: { id: string; doc: Doc; progress?: ProgressInfo; cards?: DocEntry[]; children?: ReactNode }) {
  const [sections] = useState(() => doc.blocks.filter((block): block is Heading => block.kind === 'heading'));
  const at = DOC_PAGES.findIndex((page) => page.id === id), before = DOC_PAGES[at - 1], after = DOC_PAGES[at + 1];
  const wide = sections.length === 0;
  return (
    <div className={wide ? '' : 'xl:grid xl:grid-cols-[minmax(0,1fr)_14rem] xl:gap-16'}>
      <article className={`min-w-0 text-[1.0625rem] leading-relaxed ${wide ? '' : 'max-w-[46rem]'}`}>
        <h1 className="text-[clamp(2.1rem,4.4vw,3.25rem)] leading-[1.03] tracking-[-0.04em]">{doc.title}</h1>
        <p className="mt-5 max-w-[60ch] text-xl leading-relaxed text-foreground/75"><Inline text={doc.intro} /></p>
        {progress && <Roadmap doc={doc} progress={progress} />}
        <div className="mt-8" lang={id === 'whats-new' ? 'en' : undefined}>{doc.blocks.map((block, index) => <Piece key={index} block={block} />)}</div>
        {children}
        {cards && (
          <ul aria-label={t('Every page')} className="mt-14 grid gap-3 sm:grid-cols-2">
            {cards.map((card) => <li key={card.href} className="grid"><Link href={card.href} className="group rounded-2xl bg-frame p-5 transition-colors hover:bg-peach"><span className="flex items-center justify-between gap-3 text-lg font-bold leading-snug">{card.title}<ArrowRight size={18} aria-hidden="true" className="shrink-0 transition-transform group-hover:translate-x-1" /></span><span className="mt-2 block text-[0.9375rem] leading-normal text-foreground/75">{card.intro}</span></Link></li>)}
          </ul>
        )}
        <footer className="mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-base">
          {before ? <Link href={before.href} rel="prev" className="inline-flex items-center gap-2 font-semibold underline-offset-4 hover:underline"><ArrowLeft size={18} aria-hidden="true" />{t('Previous page')}</Link> : <span />}
          <a href={`${EDIT}/${doc.locale}/${id}.md`} className="text-muted underline-offset-4 hover:text-foreground hover:underline max-sm:order-last max-sm:w-full">{t('Improve this page on GitHub')}</a>
          {after ? <Link href={after.href} rel="next" className="inline-flex items-center gap-2 font-semibold underline-offset-4 hover:underline">{t('Next page')}<ArrowRight size={18} aria-hidden="true" /></Link> : <span />}
        </footer>
      </article>
      {!wide && <div className="hidden xl:block"><Ruler sections={sections} /></div>}
    </div>
  );
}
