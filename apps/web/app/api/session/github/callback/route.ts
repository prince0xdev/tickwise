import { cookies } from 'next/headers';
import { apiUrl, GITHUB_COOKIE, SESSION_COOKIE } from '@/lib/server/config';
import { requestLocale } from '@/lib/server/locale';
import { type GithubProblem, safeReturn } from '@/lib/view';

const go = (path: string) => new Response(null, { status: 303, headers: { Location: path, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });

/** GitHub sends the browser back here. The session opens only if this browser is the one that started. */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams, jar = await cookies(), base = apiUrl();
  const started = read(jar.get(GITHUB_COOKIE)?.value);
  jar.delete({ name: GITHUB_COOKIE, path: '/api/session/github' });
  const next = safeReturn(started?.next);
  const failed = (problem: GithubProblem) => go(`/sign-in?${new URLSearchParams({ error: problem, next })}`);

  const state = query.get('state'), code = query.get('code');
  if (!base || !started || !state || started.state !== state) return failed('expired');
  if (query.get('error') === 'access_denied') return failed('denied');
  if (!code) return failed('failed');

  const response = await fetch(`${base}/api/v1/auth/github/callback?${new URLSearchParams({ code, state })}`, { headers: { Accept: 'application/json', 'Accept-Language': await requestLocale() }, redirect: 'manual', cache: 'no-store' }).catch(() => null);
  if (response?.status !== 200) {
    const reason = ((await response?.json().catch(() => null)) as { code?: string } | null)?.code;
    return failed(reason === 'registration_closed' ? 'closed' : reason === 'email_taken' ? 'email' : 'failed');
  }
  const session = (await response.json()) as { access_token: string; expires_at: string };
  jar.set(SESSION_COOKIE, session.access_token, { httpOnly: true, sameSite: 'lax', secure: !started.plain, path: '/', expires: new Date(session.expires_at) });
  return go(next);
}

function read(value: string | undefined): { state: string; next: string; plain: boolean } | null {
  try {
    const { state, next, plain } = JSON.parse(value ?? '') as Record<string, unknown>;
    return typeof state === 'string' && typeof next === 'string' ? { state, next, plain: plain === true } : null;
  } catch { return null; }
}
