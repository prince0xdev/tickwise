'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { Button, Form } from '@heroui/react';
import { ApiError, toApiError } from '@tickwise/core';
import { Field } from '../forms';
import { useSource } from '../providers';
import { LinkButton } from '../ui';
import { Split, useRegistration } from './access';

const MINIMUM = 12;
const Title = ({ children }: { children: ReactNode }) => <h1 className="text-[2.25rem] tracking-[-0.04em] sm:text-5xl">{children}</h1>;
const Problem = ({ children }: { children: ReactNode }) => (children ? <p role="alert" className="rounded-xl border border-danger bg-danger/5 px-4 py-3 font-semibold">{children}</p> : null);
const explain = (cause: unknown) => (cause instanceof ApiError ? cause.message : 'Le site est injoignable. Vérifie ta connexion.');
const Demo = () => <div className="mt-6 grid gap-6 text-lg"><p>Cette instance montre des données de démonstration. Aucun compte n’est nécessaire.</p><LinkButton href="/app" size="lg" className="justify-self-start">Entrer dans la démonstration</LinkButton></div>;

export function Register() {
  const { demo } = useSource();
  const open = useRegistration();
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const good = /^[a-z0-9_-]{3,30}$/i.test(username) && password.length >= MINIMUM;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !good) return;
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/session?nouveau', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, username, password, locale: 'fr' }) });
      if (!response.ok) throw await toApiError(response);
      window.location.assign('/appareil');
    } catch (cause) { setError(explain(cause)); setBusy(false); }
  };
  return (
    <Split>
      <Title>Créer un compte</Title>
      {demo ? <Demo /> : open === false ? <div className="mt-6 grid gap-6 text-lg"><p>Ce serveur n’accepte pas de nouveau compte. Demande à la personne qui l’héberge.</p><LinkButton href="/connexion" variant="outline" className="justify-self-start">Se connecter</LinkButton></div> : (
        <Form onSubmit={submit} className="mt-10 grid gap-5">
          <Field label="Email" type="email" value={email} onChange={setEmail} required autoComplete="email" />
          <Field label="Nom d’utilisateur" value={username} onChange={setUsername} required autoComplete="username" hint="3 à 30 lettres, chiffres ou tirets." error={username.length > 2 && !/^[a-z0-9_-]{3,30}$/i.test(username) ? 'Seulement des lettres sans accent, des chiffres et des tirets.' : undefined} />
          <Field label="Mot de passe" type="password" value={password} onChange={setPassword} required autoComplete="new-password" hint={password.length >= MINIMUM ? 'Assez long.' : `Au moins ${MINIMUM} caractères. Une phrase marche bien.`} />
          <Problem>{error}</Problem>
          <Button type="submit" size="lg" fullWidth isDisabled={busy || !good || !email}>{busy ? 'Création…' : 'Créer mon compte'}</Button>
          <p className="text-muted">Ton code ne quitte jamais ta machine. <Link href="/connexion" className="text-foreground underline underline-offset-4">J’ai déjà un compte</Link></p>
        </Form>
      )}
    </Split>
  );
}

/** Sans jeton, on demande un lien. Avec le jeton reçu par email, on choisit un nouveau mot de passe. */
export function Password({ token }: { token: string | null }) {
  const { source, demo } = useSource();
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const ready = token ? value.length >= MINIMUM : value.trim() !== '';
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !ready) return;
    setBusy(true); setError('');
    try {
      await (token ? source.request('POST', '/auth/password/reset', { body: { token, password: value } }) : source.request('POST', '/auth/password/forgot', { body: { email: value.trim() } }));
      setDone(true);
    } catch (cause) { setError(explain(cause)); }
    setBusy(false);
  };
  return (
    <Split>
      <Title>{done ? (token ? 'Mot de passe changé' : 'Regarde tes emails') : token ? 'Nouveau mot de passe' : 'Mot de passe oublié'}</Title>
      {demo ? <Demo /> : done ? (
        <div role="status" className="mt-6 grid gap-6 text-lg"><p>{token ? 'Tu peux te connecter avec.' : 'Si un compte existe avec cette adresse, un lien vient de partir. Pense aux indésirables.'}</p><LinkButton href="/connexion" variant={token ? 'primary' : 'outline'} className="justify-self-start">Se connecter</LinkButton></div>
      ) : (
        <Form onSubmit={submit} className="mt-10 grid gap-5">
          {token ? <Field key="nouveau" label="Nouveau mot de passe" type="password" value={value} onChange={setValue} required autoFocus autoComplete="new-password" hint={`Au moins ${MINIMUM} caractères.`} /> : <Field key="email" label="Email de ton compte" type="email" value={value} onChange={setValue} required autoFocus autoComplete="email" />}
          <Problem>{error}</Problem>
          <Button type="submit" size="lg" fullWidth isDisabled={busy || !ready}>{token ? 'Changer le mot de passe' : 'Recevoir un lien'}</Button>
          <p><Link href="/connexion" className="underline underline-offset-4">Retour à la connexion</Link></p>
        </Form>
      )}
    </Split>
  );
}

/** Un clic est demandé : certains lecteurs d'emails ouvrent les liens tout seuls. */
function Confirm({ token, path, title, text, action, done }: { token: string | null; path: string; title: string; text: string; action: string; done: { title: string; text: string } }) {
  const { source, demo } = useSource();
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState('');
  const run = async () => {
    setState('busy'); setError('');
    try { await source.request('POST', path, { body: { token } }); setState('done'); } catch (cause) { setError(explain(cause)); setState('idle'); }
  };
  return (
    <Split>
      <Title>{state === 'done' ? done.title : title}</Title>
      <div role="status" className="mt-6 grid gap-6 text-lg">
        {!token ? <p>Ce lien est incomplet. Ouvre-le directement depuis l’email reçu.</p> : <p>{state === 'done' ? done.text : text}</p>}
        <Problem>{error}</Problem>
        <div className="flex flex-wrap gap-3">{token && state !== 'done' && <Button size="lg" isDisabled={state === 'busy'} onPress={run}>{action}</Button>}<LinkButton href={demo || state === 'done' ? '/app' : '/connexion'} size="lg" variant={state === 'done' ? 'primary' : 'outline'}>{state === 'done' ? 'Aller à l’accueil' : 'Pas maintenant'}</LinkButton></div>
      </div>
    </Split>
  );
}

export function VerifyEmail({ token }: { token: string | null }) {
  const { demo } = useSource();
  if (demo) return <Split><Title>Vérifier ton email</Title><Demo /></Split>;
  return <Confirm token={token} path="/auth/email/verify" title="Vérifier ton email" text="Confirme que cette adresse est bien la tienne." action="C’est la mienne" done={{ title: 'Adresse vérifiée', text: 'Ton compte est prêt.' }} />;
}
export function Unsubscribe({ token }: { token: string | null }) {
  return <Confirm token={token} path="/reports/unsubscribe" title="Arrêter les rapports ?" text="Tu ne recevras plus de rapport par email. Ton suivi continue." action="Ne plus rien recevoir" done={{ title: 'C’est arrêté', text: 'Tu peux réactiver les rapports dans tes réglages.' }} />;
}
