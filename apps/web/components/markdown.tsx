import { Fragment, type ReactNode } from 'react';

/** Gras et code dans une ligne. Le reste s'affiche tel quel : aucun HTML n'est interprété. */
function inline(text: string): ReactNode {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, index) => (
    part.startsWith('**') && part.length > 4 ? <strong key={index}>{part.slice(2, -2)}</strong> : part.startsWith('`') && part.length > 2 ? <code key={index} className="mono text-[0.92em]">{part.slice(1, -1)}</code> : <Fragment key={index}>{part}</Fragment>));
}

/** Petit rendu de Markdown : titres, paragraphes et listes, ce que l'assistant écrit. */
export function Markdown({ text }: { text: string }) {
  const blocks: { list: boolean; lines: string[] }[] = [];
  for (const line of text.split('\n')) {
    const item = /^\s*[-*] /.test(line), last = blocks.at(-1);
    if (!line.trim()) blocks.push({ list: false, lines: [] });
    else if (last && last.list === item && last.lines.length) last.lines.push(line);
    else blocks.push({ list: item, lines: [line] });
  }
  return (
    <div className="grid gap-3 leading-relaxed">
      {blocks.filter((block) => block.lines.length).map((block, index) => (
        block.list ? <ul key={index} className="grid gap-1.5">{block.lines.map((line, at) => <li key={at} className="flex gap-3"><span aria-hidden="true" className="mt-[0.45em] h-3 w-1 shrink-0 rounded-[2px] bg-human" /><span className="min-w-0">{inline(line.replace(/^\s*[-*] /, ''))}</span></li>)}</ul>
          : <p key={index}>{inline(block.lines.join(' ').replace(/^#{1,6} /, ''))}</p>))}
    </div>
  );
}
