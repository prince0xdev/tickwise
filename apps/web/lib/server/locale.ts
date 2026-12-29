import 'server-only';
import { cookies, headers } from 'next/headers';
import type { Metadata } from 'next';
import { addEnglish, type Locale, pickLocale, translate } from '@tickwise/core';
import { ENGLISH } from '@/lib/english';
import { LOCALE_COOKIE } from '@/lib/locale';

addEnglish(ENGLISH);

/** La langue choisie sur le site, sinon celle du navigateur. */
export async function requestLocale(): Promise<Locale> {
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
  return chosen === 'fr' || chosen === 'en' ? chosen : pickLocale((await headers()).get('accept-language'));
}

/** Le titre d'une page, dans la langue de la personne. */
export const titled = (title: string, rest: Metadata = {}) => async (): Promise<Metadata> => ({ ...rest, title: translate(await requestLocale(), title) });
