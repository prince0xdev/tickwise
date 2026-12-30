import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const NATIVE = /<(input|button|select|option|datalist|textarea|table|details|dialog|form|label|progress|meter|fieldset)[\s>]/;

it('always goes through HeroUI, never through a native control', () => {
  const found = ['../components', '../app', '../../browser/src'].flatMap((folder) => {
    const root = fileURLToPath(new URL(folder, import.meta.url));
    return readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.tsx'))
      .flatMap((name) => readFileSync(`${root}/${name}`, 'utf8').split('\n').flatMap((line, index) => (NATIVE.test(line) ? [`${name}:${index + 1} ${NATIVE.exec(line)![0]}`] : [])));
  });
  expect(found).toEqual([]);
});
