/** Écrit les licences des paquets réellement livrés dans une extension. Un paquet sans licence arrête la construction. */
import { existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Le dossier du paquet qui contient ce fichier, ou `null` si le fichier est à nous. */
export function packageOf(file) {
  const parts = file.replaceAll('\\', '/').split('/'), at = parts.lastIndexOf('node_modules');
  return at < 0 ? null : parts.slice(0, at + (parts[at + 1]?.startsWith('@') ? 3 : 2)).join('/');
}

function noticeOf(folder) {
  const { name, version, license } = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
  const files = readdirSync(folder).filter((file) => /^(licen[cs]e|copying|notice)/i.test(file)).sort();
  if (!license && !files.length) throw new Error(`${name} : aucune licence trouvée. Ce paquet ne peut pas être livré.`);
  return { id: `${name}@${version}`, license: license ?? 'voir le texte', text: files.map((file) => readFileSync(join(folder, file), 'utf8').trim()).join('\n\n') };
}

/** `metafiles` : ce qu'esbuild a mis dans les fichiers. `extra` : textes à joindre, comme ceux des polices. */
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
