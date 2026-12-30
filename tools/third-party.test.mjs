import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { packageOf, writeNotices } from './third-party.mjs';

test('retrouve le paquet d’un fichier, même rangé par pnpm', () => {
  assert.equal(packageOf('/w/node_modules/.pnpm/a@1/node_modules/@x/a/dist/i.js'), '/w/node_modules/.pnpm/a@1/node_modules/@x/a');
  assert.equal(packageOf('/w/node_modules/b/i.js'), '/w/node_modules/b');
  assert.equal(packageOf('/w/src/i.js'), null);
});

test('joint la licence des paquets livrés et refuse un paquet sans licence', () => {
  const root = mkdtempSync(join(tmpdir(), 'tickwise-licences-'));
  const add = (name, content) => { const folder = join(root, 'node_modules', name); mkdirSync(folder, { recursive: true }); writeFileSync(join(folder, 'package.json'), JSON.stringify({ name, version: '1.0.0', ...content })); return folder; };
  writeFileSync(join(add('livre', { license: 'MIT' }), 'LICENSE'), 'Copyright Ada');
  add('retire', { license: 'MIT' }); add('inconnu', {});
  const meta = (inputs) => [{ outputs: { 'a.js': { inputs: Object.fromEntries(Object.entries(inputs).map(([name, bytesInOutput]) => [join(root, 'node_modules', name, 'i.js'), { bytesInOutput }])) } } }];
  const output = join(root, 'NOTICES.txt');
  assert.deepEqual(writeNotices(output, meta({ livre: 10, retire: 0 })), ['livre@1.0.0']);
  assert.match(readFileSync(output, 'utf8'), /livre@1\.0\.0\nLicense: MIT\n\nCopyright Ada/);
  assert.throws(() => writeNotices(output, meta({ inconnu: 5 })), /no license found/);
});
