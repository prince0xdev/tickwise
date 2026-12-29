'use client';

import Link from 'next/link';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Button, Input, Label, TextField } from '@heroui/react';
import { ApiError, toApiError } from '@tickwise/core';
import { useSource } from '../providers';
import { LinkButton, Logo } from '../ui';

/** Moitié formulaire, moitié règle géante. */
function Split({ children }: { children: ReactNode }) {
  const ticks = [28, 28, 46, 28, 28, 62, 28, 28, 46, 28, 28, 88];
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-[clamp(1.25rem,5vw,5rem)] py-8"><Link href="/" aria-label="Tickwise, présentation" className="self-start"><Logo /></Link><div className="my-auto w-full max-w-md py-14">{children}</div></div>
      <div aria-hidden="true" className="hidden bg-peach lg:flex lg:flex-col lg:justify-end">
        <div className="flex h-[70vh] items-end justify-around px-6">{ticks.map((height, index) => <span key={index} className={`tick ${index === 11 ? 'w-12 bg-agent' : 'w-4 bg-human'}`} style={{ height: `${height}%`, '--i': index * 5 } as React.CSSProperties} />)}</div>
        <div className="h-28 bg-human" />
      </div>
    </main>
  );
}

export function Login({ next }: { next: string }) {
  const { demo } = useSource();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      if (!response.ok) throw await toApiError(response);
      window.location.assign(next);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Le site est injoignable. Vérifie ta connexion.');
      setBusy(false);
    }
  };
  return (
    <Split>
      <h1 className="text-[clamp(2.75rem,5vw,4.5rem)] tracking-[-0.045em]">Connexion</h1>
      {demo ? (
        <div className="mt-6 grid gap-6 text-lg"><p>Cette instance montre des données de démonstration. Aucun compte n’est nécessaire.</p><LinkButton href="/app" size="lg" className="justify-self-start">Entrer dans la démonstration</LinkButton></div>
      ) : (
        <form onSubmit={submit} className="mt-10 grid gap-5">
          <TextField type="email" name="email" value={email} onChange={setEmail} isRequired fullWidth autoComplete="email"><Label>Email</Label><Input /></TextField>
          <TextField type="password" name="password" value={password} onChange={setPassword} isRequired fullWidth autoComplete="current-password"><Label>Mot de passe</Label><Input /></TextField>
          {error && <p role="alert" className="border-2 border-foreground bg-white px-4 py-3 font-semibold">{error}</p>}
          <Button type="submit" size="lg" fullWidth isDisabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}</Button>
        </form>
      )}
    </Split>
  );
}

export function Device({ code: initial }: { code: string }) {
  const { source, demo } = useSource();
  const [code, setCode] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<'approved' | 'denied' | null>(null);
  const answer = async (approve: boolean) => {
    if (!code.trim() || busy) return;
    setBusy(true); setError('');
    try {
      await source.approveDevice(code.trim().toUpperCase(), approve);
      setResult(approve ? 'approved' : 'denied');
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) return window.location.assign(`/connexion?retour=${encodeURIComponent(`/appareil?code=${encodeURIComponent(code.trim())}`)}`);
      setError(cause instanceof ApiError && (cause.status === 422 || cause.status === 404) ? 'Ce code est inconnu ou a expiré. Relance la connexion dans VS Code.' : cause instanceof Error ? cause.message : 'Réessaie dans un instant.');
    }
    setBusy(false);
  };
  return (
    <Split>
      {result ? (
        <div role="status"><h1 className="text-[clamp(2.75rem,5vw,4.5rem)] tracking-[-0.045em]">{result === 'approved' ? 'VS Code est connecté' : 'Connexion refusée'}</h1><p className="mb-8 mt-6 text-lg">{result === 'approved' ? 'Tu peux fermer cette page et revenir à ton code.' : 'Aucune clé n’a été créée.'}{demo && ' En démonstration, rien n’est vraiment connecté.'}</p><LinkButton href="/app" variant="outline">Aller à l’accueil</LinkButton></div>
      ) : (
        <form onSubmit={(event) => { event.preventDefault(); void answer(true); }}>
          <h1 className="text-[clamp(2.75rem,5vw,4.5rem)] tracking-[-0.045em]">Connecter VS Code</h1>
          <p className="mb-8 mt-6 text-lg">Dans VS Code, lance « Tickwise : se connecter ». Vérifie que le code affiché est bien le même ici.</p>
          <TextField value={code} onChange={setCode} isRequired fullWidth autoComplete="off"><Label>Code affiché par VS Code</Label><Input placeholder="ABCD-1234" spellCheck={false} className="mono h-16 text-center text-2xl font-bold uppercase tracking-widest sm:text-3xl" /></TextField>
          {error && <p role="alert" className="mt-4 border-2 border-foreground bg-white px-4 py-3 font-semibold">{error}</p>}
          <p className="mt-4 text-muted">Cet éditeur pourra envoyer ton activité et lire tes statistiques. N’approuve pas un code que tu n’as pas demandé.</p>
          <div className="mt-6 flex flex-wrap gap-3"><Button type="submit" size="lg" isDisabled={!code.trim() || busy}>Approuver</Button><Button variant="outline" size="lg" isDisabled={!code.trim() || busy} onPress={() => answer(false)}>Refuser</Button></div>
        </form>
      )}
    </Split>
  );
}
