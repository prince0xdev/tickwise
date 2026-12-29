import { cookies } from 'next/headers';
import { translate } from '@tickwise/core';
import { requestLocale } from '@/lib/server/locale';
import { apiUrl, isSameOrigin, SESSION_COOKIE } from '@/lib/server/config';

const problem = async (status: number, code: string, french: string) => {
  const detail = translate(await requestLocale(), french);
  return Response.json({ type: 'about:blank', title: detail, status, code, detail }, { status });
};

/** Ouvre la session, après une connexion ou une inscription (`?nouveau`). Le jeton reste dans un cookie HttpOnly, hors de portée du JavaScript. */
export async function POST(request: Request) {
  const base = apiUrl();
  if (!base) return problem(503, 'demo_mode', 'La connexion est désactivée en démonstration.');
  if (!isSameOrigin(request)) return problem(403, 'cross_origin', 'Requête refusée.');

  const route = new URL(request.url).searchParams.has('nouveau') ? 'register' : 'login';
  const response = await fetch(`${base}/api/v1/auth/${route}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'Accept-Language': await requestLocale() }, body: await request.text(), cache: 'no-store',
  }).catch(() => null);
  if (!response) return problem(502, 'api_unreachable', 'L’API est injoignable.');
  if (!response.ok) return new Response(response.body, { status: response.status, headers: { 'Content-Type': 'application/problem+json' } });

  const session = (await response.json()) as { access_token: string; expires_at: string; user: unknown };
  (await cookies()).set(SESSION_COOKIE, session.access_token, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', expires: new Date(session.expires_at),
  });
  return Response.json({ user: session.user });
}

export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return problem(403, 'cross_origin', 'Requête refusée.');
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  const base = apiUrl();
  if (base && token) await fetch(`${base}/api/v1/auth/logout`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
  jar.delete(SESSION_COOKIE);
  return new Response(null, { status: 204 });
}
