import { cookies } from 'next/headers';
import { translate } from '@tickwise/core';
import { apiUrl, GITHUB_COOKIE, isPlainHttp, isSameOrigin } from '@/lib/server/config';
import { requestLocale } from '@/lib/server/locale';
import { safeReturn } from '@/lib/view';

const problem = async (status: number, code: string, english: string) => {
  const detail = translate(await requestLocale(), english);
  return Response.json({ type: 'about:blank', title: detail, status, code, detail }, { status });
};

/** Starts signing in with GitHub. The cookie ties the answer to this browser: nobody can sign someone else in to their own account. */
export async function POST(request: Request) {
  const base = apiUrl();
  if (!base) return problem(503, 'demo_mode', 'Signing in is turned off in the demo.');
  if (!isSameOrigin(request)) return problem(403, 'cross_origin', 'Request refused.');

  const input = (await request.json().catch(() => null)) as { next?: unknown; timezone?: unknown } | null;
  const query = typeof input?.timezone === 'string' ? `?${new URLSearchParams({ timezone: input.timezone.slice(0, 64) })}` : '';
  const response = await fetch(`${base}/api/v1/auth/github/redirect${query}`, { headers: { 'Accept-Language': await requestLocale() }, redirect: 'manual', cache: 'no-store' }).catch(() => null);
  if (!response) return problem(502, 'api_unreachable', 'The API can’t be reached.');
  const address = response.headers.get('location') ?? '';
  const url = URL.canParse(address) ? new URL(address) : null, state = url?.searchParams.get('state');
  if (response.status !== 302 || !url || !/^https?:$/.test(url.protocol) || !state) return problem(502, 'github_unavailable', 'GitHub sign-in isn’t available right now.');

  const plain = isPlainHttp(request);
  (await cookies()).set(GITHUB_COOKIE, JSON.stringify({ state, plain, next: safeReturn(typeof input?.next === 'string' ? input.next : null) }), { httpOnly: true, sameSite: 'lax', secure: !plain, path: '/api/session/github', maxAge: 600 });
  return Response.json({ authorize_url: url.href });
}
