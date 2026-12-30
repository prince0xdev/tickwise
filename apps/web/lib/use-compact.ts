'use client';

import { useSyncExternalStore } from 'react';

const QUERY = '(max-width: 639px)';
const watch = (change: () => void) => { const media = matchMedia(QUERY); media.addEventListener('change', change); return () => media.removeEventListener('change', change); };

/** True on a phone screen. Used when the layout changes its content, not only its size. */
export const useCompact = () => useSyncExternalStore(watch, () => matchMedia(QUERY).matches, () => false);
