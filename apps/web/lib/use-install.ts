import { useEffect, useSyncExternalStore } from 'react';

/** Where installing the website as an app stands. */
export type Install = 'ready' | 'installed' | 'ios' | 'insecure' | 'manual';
interface InstallPrompt extends Event { prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }> }

let offer: InstallPrompt | null = null;
let installed = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** A recent iPad presents itself as a Mac: only the touch screen tells them apart. */
export const isApple = ({ userAgent, maxTouchPoints }: { userAgent: string; maxTouchPoints: number }) => /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);

export function installState(at: { offered: boolean; installed: boolean; standalone: boolean; secure: boolean; apple: boolean }): Install {
  if (at.installed || at.standalone) return 'installed';
  if (at.offered) return 'ready';
  if (at.apple) return 'ios';
  return at.secure ? 'manual' : 'insecure';
}

const read = () => installState({ offered: offer !== null, installed, standalone: matchMedia('(display-mode: standalone)').matches, secure: isSecureContext, apple: isApple(navigator) });
/** Empty during the server render, which doesn't know the device. */
export const useInstall = (): Install | null => useSyncExternalStore(subscribe, read, () => null);

export async function install(): Promise<void> {
  const current = offer;
  if (!current) return;
  offer = null; // The browser only lets a proposal be used once.
  await current.prompt();
  changed();
}

/** The browser offers the installation only once, early: we must listen from the start. */
export function useInstallOffer(): void {
  useEffect(() => {
    const keep = (event: Event) => { event.preventDefault(); offer = event as InstallPrompt; changed(); };
    const done = () => { installed = true; offer = null; changed(); };
    window.addEventListener('beforeinstallprompt', keep);
    window.addEventListener('appinstalled', done);
    // In development, port 3000 serves other projects: the offline page isn't installed there.
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => undefined);
    return () => { window.removeEventListener('beforeinstallprompt', keep); window.removeEventListener('appinstalled', done); };
  }, []);
}
