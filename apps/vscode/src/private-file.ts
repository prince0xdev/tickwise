import { mkdir, readFile, realpath, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

/** Le contenu du fichier, vide s'il n'existe pas. */
export async function readText(path: string): Promise<string> {
  try { return await readFile(path, 'utf8'); } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return '';
    throw error;
  }
}

/** Écrit à côté puis renomme : le fichier n'est jamais à moitié écrit. Il contient une clé, donc 0600. */
export async function writePrivate(path: string, text: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const target = await realpath(path).catch(() => path);
  await writeFile(`${target}.tickwise.tmp`, text, { mode: 0o600 });
  await rename(`${target}.tickwise.tmp`, target);
}
