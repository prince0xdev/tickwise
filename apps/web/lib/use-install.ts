import { useEffect, useSyncExternalStore } from 'react';

/** Où en est l'installation du site comme application. */
export type Install = 'ready' | 'installed' | 'ios' | 'insecure' | 'manual';
interface InstallPrompt extends Event { prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }> }

let offer: InstallPrompt | null = null;
let installed = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** Un iPad récent se présente comme un Mac : seul l'écran tactile les distingue. */
export const isApple = ({ userAgent, maxTouchPoints }: { userAgent: string; maxTouchPoints: number }) => /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);

export function installState(at: { offered: boolean; installed: boolean; standalone: boolean; secure: boolean; apple: boolean }): Install {
  if (at.installed || at.standalone) return 'installed';
  if (at.offered) return 'ready';
  if (at.apple) return 'ios';
  return at.secure ? 'manual' : 'insecure';
}

const read = () => installState({ offered: offer !== null, installed, standalone: matchMedia('(display-mode: standalone)').matches, secure: isSecureContext, apple: isApple(navigator) });
/** Vide pendant le rendu du serveur, qui ne connaît pas l'appareil. */
export const useInstall = (): Install | null => useSyncExternalStore(subscribe, read, () => null);

export async function install(): Promise<void> {
  const current = offer;
  if (!current) return;
  offer = null; // Le navigateur ne laisse servir une proposition qu'une fois.
  await current.prompt();
  changed();
}

/** Le navigateur propose l'installation une seule fois, tôt : il faut l'écouter dès le départ. */
export function useInstallOffer(): void {
  useEffect(() => {
    const keep = (event: Event) => { event.preventDefault(); offer = event as InstallPrompt; changed(); };
    const done = () => { installed = true; offer = null; changed(); };
    window.addEventListener('beforeinstallprompt', keep);
    window.addEventListener('appinstalled', done);
    // En développement, le port 3000 sert à d'autres projets : la page hors ligne n'y est pas installée.
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => undefined);
    return () => { window.removeEventListener('beforeinstallprompt', keep); window.removeEventListener('appinstalled', done); };
  }, []);
}
