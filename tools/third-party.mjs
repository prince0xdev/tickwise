/** Writes the licenses of the packages that really ship in an extension. A package without a license stops the build. */
import { existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** The folder of the package that holds this file, or `null` if the file is ours. */
export function packageOf(file) {
  const parts = file.replaceAll('\\', '/').split('/'), at = parts.lastIndexOf('node_modules');
  return at < 0 ? null : parts.slice(0, at + (parts[at + 1]?.startsWith('@') ? 3 : 2)).join('/');
}

function noticeOf(folder) {
  const { name, version, license } = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
  const files = readdirSync(folder).filter((file) => /^(licen[cs]e|copying|notice)/i.test(file)).sort();
  if (!license && !files.length) throw new Error(`${name}: no license found. This package cannot ship.`);
  return { id: `${name}@${version}`, license: license ?? 'see the text', text: files.map((file) => readFileSync(join(folder, file), 'utf8').trim()).join('\n\n') };
}

/** `metafiles`: what esbuild put in the files. `extra`: texts to add, such as font licenses. */
export function writeNotices(output, metafiles, extra = {}, more = []) {
  const folders = new Set(more.map((folder) => realpathSync(folder)));
  for (const { outputs } of metafiles) for (const { inputs } of Object.values(outputs)) for (const [file, { bytesInOutput }] of Object.entries(inputs)) {
    const folder = bytesInOutput > 0 ? packageOf(resolve(file)) : null;
    if (folder && existsSync(join(folder, 'package.json'))) folders.add(folder);
  }
  const notices = new Map([...folders].filter((folder) => !JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')).name.startsWith('@tickwise/')).map((folder) => { const notice = noticeOf(folder); return [notice.id, notice]; }));
  const parts = [...notices.values()].sort((a, b) => a.id.localeCompare(b.id)).map(({ id, license, text }) => `${id}\nLicense: ${license}\n\n${text || 'The package only names its license.'}`);
  for (const [title, file] of Object.entries(extra)) parts.push(`${title}\n\n${readFileSync(file, 'utf8').trim()}`);
  writeFileSync(output, `This package includes the following third-party work.\n\n${parts.join(`\n\n${'-'.repeat(78)}\n\n`)}\n`);
  return [...notices.keys()];
}
