import { readFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';

export interface GitInfo { root: string; branch: string | null }

/** Goes up to the repository and reads the branch in HEAD, without running `git`. Handles worktrees. */
export async function findGit(start: string): Promise<GitInfo | null> {
  for (let folder = start; ; folder = dirname(folder)) {
    const branch = await readHead(join(folder, '.git'));
    if (branch !== undefined) return { root: folder, branch };
    if (dirname(folder) === folder) return null;
  }
}

async function readHead(git: string): Promise<string | null | undefined> {
  const head = await readText(join(git, 'HEAD')) ?? await (async () => {
    const link = /^gitdir: (.+)$/m.exec(await readText(git) ?? '')?.[1];
    return link && readText(join(resolve(dirname(git), link.trim()), 'HEAD'));
  })();
  if (!head) return undefined;
  return /^ref: refs\/heads\/(.+)$/m.exec(head)?.[1]?.trim() ?? null;
}

const readText = (path: string) => readFile(path, 'utf8').catch(() => undefined);

/** The path sent to the server: relative to the project, or only the file name if it's elsewhere. */
export function relativeEntity(path: string, root: string | null): string {
  const clean = path.replaceAll('\\', '/');
  const base = root?.replaceAll('\\', '/').replace(/\/$/, '');
  return base && clean.startsWith(`${base}/`) ? clean.slice(base.length + 1) : basename(clean);
}
