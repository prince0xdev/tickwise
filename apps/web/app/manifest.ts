import type { MetadataRoute } from 'next';
import { translate } from '@tickwise/core';
import { requestLocale } from '@/lib/server/locale';

/** Permet d'installer le site comme une application, sur téléphone et ordinateur. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const language = await requestLocale();
  const icons = [{ src: '/app-192.png', sizes: '192x192', type: 'image/png' }];
  return {
    id: '/app', start_url: '/app', scope: '/', display: 'standalone', lang: language,
    name: 'Tickwise', short_name: 'Tickwise',
    description: translate(language, 'Le temps de code et le travail des agents IA, sur une seule règle. Open source et auto-hébergeable.'),
    background_color: '#f0ede4', theme_color: '#f0ede4', categories: ['productivity', 'developer'],
    icons: [...icons, { src: '/app-512.png', sizes: '512x512', type: 'image/png' }, { src: '/app-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
    shortcuts: [
      { name: translate(language, 'Journal'), url: '/app/journal', icons },
      { name: translate(language, 'Agents IA'), url: '/app/agents', icons },
      { name: translate(language, 'Objectifs'), url: '/app/objectifs', icons },
    ],
  };
}
