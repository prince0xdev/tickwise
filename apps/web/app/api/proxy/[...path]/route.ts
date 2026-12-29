import { cookies } from 'next/headers';
import { translate } from '@tickwise/core';
import { requestLocale } from '@/lib/server/locale';
import { apiUrl, isSameOrigin, SESSION_COOKIE } from '@/lib/server/config';

const problem = async (status: number, code: string, french: string) => {
  const detail = translate(await requestLocale(), french);
  return Response.json({ type: 'about:blank', title: detail, status, code, detail }, { status });
};

/** Relaie /api/proxy/api/v1/… vers l'API, en ajoutant le jeton du cookie. */
async function relay(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const base = apiUrl();
  if (!base) return problem(503, 'demo_mode', 'Aucune API n’est configurée.');
  if (request.method !== 'GET' && !isSameOrigin(request)) return problem(403, 'cross_origin', 'Requête refusée.');

  const { path } = await context.params;
  if (path[0] !== 'api' || path[1] !== 'v1' || path.some((part) => part === '..' || part === '.')) return problem(404, 'not_found', 'Route inconnue.');

  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const headers = new Headers({ Accept: request.headers.get('accept') ?? 'application/json', 'Accept-Language': await requestLocale() });
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('Content-Type', contentType);

  const target = `${base}/${path.map(encodeURIComponent).join('/')}${new URL(request.url).search}`;
  const response = await fetch(target, {
    method: request.method, headers, cache: 'no-store', redirect: 'manual', signal: request.signal,
    body: request.method === 'GET' || request.method === 'DELETE' ? undefined : await request.arrayBuffer(),
  }).catch(() => null);
  if (!response) return problem(502, 'api_unreachable', 'L’API est injoignable.');

  // Rien de ce qui vient de l'API ne doit s'exécuter comme une page du site.
  const out = new Headers({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" });
  for (const name of ['content-type', 'content-disposition', 'retry-after']) {
    const value = response.headers.get(name);
    if (value) out.set(name, value);
  }
  return new Response(response.status === 204 ? null : response.body, { status: response.status, headers: out });
}

export { relay as GET, relay as POST, relay as PUT, relay as PATCH, relay as DELETE };
