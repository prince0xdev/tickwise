import { mkdir, readFile, realpath, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

/** The content of the file, empty if it doesn't exist. */
export async function readText(path: string): Promise<string> {
  try { return await readFile(path, 'utf8'); } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return '';
    throw error;
  }
}

/** Writes next to it, then renames: the file is never half written. It holds a key, hence 0600. */
export async function writePrivate(path: string, text: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const target = await realpath(path).catch(() => path);
  await writeFile(`${target}.tickwise.tmp`, text, { mode: 0o600 });
  await rename(`${target}.tickwise.tmp`, target);
}
