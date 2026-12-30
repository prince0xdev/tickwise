import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { addFrench, demoGoals, formatClock, formatDuration, pickLocale, readLocaleFrom, t, words } from '@tickwise/core';
import { FRENCH as CORE } from '../../../packages/core/src/french';
import { FRENCH as BROWSER } from '../../browser/src/french';
import { FRENCH as EDITOR } from '../../vscode/src/french';
import { FRENCH as NEOVIM } from '../../neovim/src/french';
import { FRENCH as SITE } from '../lib/french';

const PARTS = [
  { name: 'shared code', folders: ['../../../packages/core/src'], own: CORE },
  { name: 'website', folders: ['../components', '../lib', '../app'], own: SITE },
  { name: 'browser extension', folders: ['../../browser/src'], own: BROWSER },
  { name: 'Neovim plugin', folders: ['../../neovim/src'], own: NEOVIM },
  { name: 'VS Code extension', folders: ['../../vscode/src'], own: EDITOR },
];
/** A constant's text needs a translation if it looks like a sentence, not like an identifier. */
const SENTENCE = /^[A-Z][a-z’]+,? [a-z]+( |$)|[a-z]’[a-z]/;
/** Never translated: they go to the server, stay between developers, or are a proper noun. */
const KEPT = ['Projet masqué', 'masqué', '’', 'Inès', 'Français', 'useSource must be used inside Providers.', 'Ctrl+K'];

/** The same in both languages: identifiers, dates, addresses and proper nouns. */
const SAME = /^[a-z0-9_-]+$|[/@]|\.md$|^(TypeScript|JavaScript|PHP|S?CSS|HTML|JSON|YAML|SQL|Markdown|VS Code|Terminal|Studio|Claude Code|Codex|Cursor|OpenAI|GitHub|GitLab|Slack|Copilot)$/;

/** The sentences given to t(), words(), titled() and problem(), and the sentences left outside. */
function read(folder: string) {
  const root = fileURLToPath(new URL(folder, import.meta.url));
  const used = new Set<string>(), forgotten: string[] = [];
  for (const name of readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((file) => /\.tsx?$/.test(file) && !file.endsWith('french.ts'))) {
    const source = ts.createSourceFile(name, readFileSync(`${root}/${name}`, 'utf8'), ts.ScriptTarget.Latest, true, name.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const visit = (node: ts.Node, inWords = false) => {
      if (ts.isCallExpression(node)) {
        const called = node.expression.getText();
        if (called === 'words') { node.arguments.forEach((item) => visit(item, true)); return; }
        const at = { t: 0, titled: 0, translate: 1, problem: 2 }[called];
        if (at !== undefined) {
          const seek = (item: ts.Node) => { if (ts.isStringLiteral(item)) used.add(item.text.trim()); else if (ts.isConditionalExpression(item)) { seek(item.whenTrue); seek(item.whenFalse); } else visit(item, inWords); };
          node.arguments.forEach((item, index) => (index === at ? seek(item) : visit(item, inWords)));
          return;
        }
      }
      if (ts.isJsxText(node) && /[A-Za-zÀ-ÿ]{3}/.test(node.text) && !KEPT.includes(node.text.trim())) forgotten.push(`${name} : ${node.text.trim()}`);
      if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && !(ts.isPropertyAssignment(node.parent) && node.parent.name === node)) {
        if (inWords) used.add(node.text); else if (SENTENCE.test(node.text) && !KEPT.includes(node.text)) forgotten.push(`${name} : ${node.text}`);
      }
      ts.forEachChild(node, (child) => visit(child, inWords));
    };
    visit(source);
  }
  return { used, forgotten };
}

describe('the French is complete', () => {
  for (const { name, folders, own } of PARTS) it(name, () => {
    const found = folders.map(read);
    const used = new Set(found.flatMap((item) => [...item.used]));
    const known = { ...CORE, ...own };
    expect(found.flatMap((item) => item.forgotten), 'texts to put in t() or words()').toEqual([]);
    expect([...used].filter((text) => /[A-Za-zÀ-ÿ]{2}/.test(text.replace(/\{\d\}/g, '')) && !(text in known) && !KEPT.includes(text) && !SAME.test(text)), 'sentences without French').toEqual([]);
    if (own !== CORE) expect(Object.keys(own).filter((text) => !used.has(text)), 'unused sentences').toEqual([]);
  });
  it('keeps the same holes as the English', () => {
    const holes = (text: string) => [...new Set(text.match(/\{\d\}/g))].sort().join();
    expect([CORE, SITE, EDITOR, BROWSER].flatMap(Object.entries).filter(([english, french]) => holes(english) !== holes(french))).toEqual([]);
  });
});

describe('the language', () => {
  it('translates when read, even a constant', () => {
    addFrench(SITE);
    const names = words({ save: 'Save', deep: [['x', 'Cancel']] });
    expect(names.save).toBe('Save');
    readLocaleFrom(() => 'fr');
    try {
      expect([names.save, names.deep[0]![1], t(', on {0}', '3'), t('Delete {0}?', '$&')]).toEqual(['Enregistrer', 'Annuler', ', le 3', 'Supprimer $& ?']);
      expect([formatDuration(16_320), formatClock('2026-12-29T07:05:00Z', 'UTC')]).toEqual(['4\u00a0h\u00a032', '7\u00a0h\u00a005']);
    } finally { readLocaleFrom(() => 'en'); }
  });
  it('never translates the codes of the contract', () => {
    addFrench(SITE);
    const codes = () => demoGoals.map(({ metric, direction, period }) => [metric, direction, period]);
    const english = codes(), title = demoGoals[0]!.title;
    readLocaleFrom(() => 'fr');
    try { expect(codes()).toEqual(english); expect(demoGoals[0]!.title).not.toBe(title); } finally { readLocaleFrom(() => 'en'); }
  });
  it('follows the browser, and speaks English when nothing is said', () => {
    expect([pickLocale('fr-CA,fr;q=0.9,en;q=0.8'), pickLocale('de,en;q=0.7,fr;q=0.3'), pickLocale('es'), pickLocale(null), pickLocale('*')]).toEqual(['fr', 'en', 'en', 'en', 'en']);
  });
});
