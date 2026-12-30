/** What GitHub says right now. Only used when the person who hosts the website asks for it: by default, an instance calls nobody. */
const REPOSITORY = 'prince0xdev/tickwise';
export interface Change { number: number; title: string; url: string; author: string; date: string }
export interface Activity { open: Change[]; merged: Change[] }
interface Pull { number: number; title: string; html_url: string; created_at: string; merged_at: string | null; state: string; author_association: string; user: { login: string } | null }

export const isLive = () => process.env.TICKWISE_LIVE_DOCS === '1';

/** Kept for a while, so that a busy page doesn't use up GitHub's limit. An error or a slow answer gives `null`. */
async function ask(url: string, seconds: number): Promise<Response | null> {
  try {
    const response = await fetch(url, { next: { revalidate: seconds }, signal: AbortSignal.timeout(4000) } as RequestInit);
    return response.ok ? response : null;
  } catch { return null; }
}

/** A file of the `main` branch, one minute old at most on our side. */
export async function liveFile(name: string): Promise<string | null> {
  try { return (await (await ask(`https://raw.githubusercontent.com/${REPOSITORY}/main/${name}`, 60))?.text()) ?? null; } catch { return null; }
}

/** People already part of the project. A stranger can't put a message on the website by opening a pull request. */
const KNOWN = ['OWNER', 'MEMBER', 'COLLABORATOR', 'CONTRIBUTOR'];
export function readActivity(pulls: Pull[]): Activity {
  const change = (pull: Pull, date: string): Change => ({ number: pull.number, title: pull.title, url: `https://github.com/${REPOSITORY}/pull/${pull.number}`, author: pull.user?.login ?? '', date });
  const latest = (list: Change[]) => list.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const known = pulls.filter((pull) => KNOWN.includes(pull.author_association));
  return {
    open: latest(known.filter((pull) => pull.state === 'open').map((pull) => change(pull, pull.created_at))),
    merged: latest(known.filter((pull) => pull.merged_at).map((pull) => change(pull, pull.merged_at!))),
  };
}
/** The unsigned API allows 60 calls an hour: one every two minutes at most. */
export async function liveActivity(): Promise<Activity | null> {
  try {
    const pulls: unknown = await (await ask(`https://api.github.com/repos/${REPOSITORY}/pulls?state=all&sort=updated&direction=desc&per_page=50`, 120))?.json();
    return Array.isArray(pulls) ? readActivity(pulls as Pull[]) : null;
  } catch { return null; }
}
