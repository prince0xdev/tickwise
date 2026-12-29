'use client';

import { useSyncExternalStore } from 'react';

const QUERY = '(max-width: 639px)';
const watch = (change: () => void) => { const media = matchMedia(QUERY); media.addEventListener('change', change); return () => media.removeEventListener('change', change); };

/** Vrai sur un écran de téléphone. Sert quand la mise en page change de contenu, pas seulement de taille. */
export const useCompact = () => useSyncExternalStore(watch, () => matchMedia(QUERY).matches, () => false);
