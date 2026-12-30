import 'server-only';
import { cookies, headers } from 'next/headers';
import type { Metadata } from 'next';
import { addFrench, type Locale, pickLocale, translate } from '@tickwise/core';
import { FRENCH } from '@/lib/french';
import { LOCALE_COOKIE } from '@/lib/locale';

addFrench(FRENCH);

/** The language chosen on the website, otherwise the browser's. */
export async function requestLocale(): Promise<Locale> {
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
  return chosen === 'fr' || chosen === 'en' ? chosen : pickLocale((await headers()).get('accept-language'));
}

/** A page's title, in the person's language. */
export const titled = (title: string, rest: Metadata = {}) => async (): Promise<Metadata> => ({ ...rest, title: translate(await requestLocale(), title) });
