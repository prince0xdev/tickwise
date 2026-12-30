import type { MetadataRoute } from 'next';
import { translate } from '@tickwise/core';
import { requestLocale } from '@/lib/server/locale';

/** Lets people install the website as an app, on phones and computers. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const language = await requestLocale();
  const icons = [{ src: '/app-192.png', sizes: '192x192', type: 'image/png' }];
  return {
    id: '/app', start_url: '/app', scope: '/', display: 'standalone', lang: language,
    name: 'Tickwise', short_name: 'Tickwise',
    description: translate(language, 'Coding time and AI agent work, on a single ruler. Open source and self-hostable.'),
    background_color: '#f0ede4', theme_color: '#f0ede4', categories: ['productivity', 'developer'],
    icons: [...icons, { src: '/app-512.png', sizes: '512x512', type: 'image/png' }, { src: '/app-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
    shortcuts: [
      { name: translate(language, 'Journal'), url: '/app/journal', icons },
      { name: translate(language, 'AI agents'), url: '/app/agents', icons },
      { name: translate(language, 'Goals'), url: '/app/objectifs', icons },
    ],
  };
}
