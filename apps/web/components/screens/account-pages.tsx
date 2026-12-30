'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { Button, Form } from '@heroui/react';
import { ApiError, locale, t, toApiError } from '@tickwise/core';
import { Field } from '../forms';
import { useSource } from '../providers';
import { LinkButton } from '../ui';
import { GithubButton, Split, useMeta } from './access';

const MINIMUM = 12;
const Title = ({ children }: { children: ReactNode }) => <h1 className="text-[2.25rem] tracking-[-0.04em] sm:text-5xl">{children}</h1>;
const Problem = ({ children }: { children: ReactNode }) => (children ? <p role="alert" className="rounded-xl border border-danger bg-danger/5 px-4 py-3 font-semibold">{children}</p> : null);
const explain = (cause: unknown) => (cause instanceof ApiError ? cause.message : t('The site can’t be reached. Check your connection.'));
const Demo = () => <div className="mt-6 grid gap-6 text-lg"><p>{t('This instance shows sample data. You don’t need an account.')}</p><LinkButton href="/app" size="lg" className="justify-self-start">{t('Enter the demo')}</LinkButton></div>;

export function Register() {
  const { demo } = useSource();
  const meta = useMeta(), open = meta === undefined ? null : meta?.registration_open ?? false;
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
      const response = await fetch('/api/session?new', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, username, password, locale: locale() }) });
      if (!response.ok) throw await toApiError(response);
      window.location.assign('/device');
    } catch (cause) { setError(explain(cause)); setBusy(false); }
  };
  return (
    <Split>
      <Title>{t('Create an account')}</Title>
      {demo ? <Demo /> : open === false ? <div className="mt-6 grid gap-6 text-lg"><p>{t('This server doesn’t accept new accounts. Ask the person who hosts it.')}</p><LinkButton href="/sign-in" variant="outline" className="justify-self-start">{t('Sign in')}</LinkButton></div> : (
        <Form onSubmit={submit} className="mt-10 grid gap-5">
          <Field label={t('Email')} type="email" value={email} onChange={setEmail} required autoComplete="email" />
          <Field label={t('Username')} value={username} onChange={setUsername} required autoComplete="username" hint={t('3 to 30 letters, digits or hyphens.')} error={username.length > 2 && !/^[a-z0-9_-]{3,30}$/i.test(username) ? t('Only unaccented letters, digits and hyphens.') : undefined} />
          <Field label={t('Password')} type="password" value={password} onChange={setPassword} required autoComplete="new-password" hint={password.length >= MINIMUM ? t('Long enough.') : t('At least {0} characters. A sentence works well.', MINIMUM)} />
          <Problem>{error}</Problem>
          <Button type="submit" size="lg" fullWidth isDisabled={busy || !good || !email}>{busy ? t('Creating…') : t('Create my account')}</Button>
          {meta?.github_sign_in && <GithubButton next="/device" onError={setError} />}
          <p className="text-muted">{t('Your code never leaves your computer. ')}<Link href="/sign-in" className="text-foreground underline underline-offset-4">{t('I already have an account')}</Link></p>
        </Form>
      )}
    </Split>
  );
}

/** Without a token, we ask for a link. With the token received by email, the person chooses a new password. */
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
      <Title>{done ? (token ? t('Password changed') : t('Check your email')) : token ? t('New password') : t('Forgot password')}</Title>
      {demo ? <Demo /> : done ? (
        <div role="status" className="mt-6 grid gap-6 text-lg"><p>{token ? t('You can sign in with it.') : t('If an account exists with this address, a link is on its way. Check your spam folder too.')}</p><LinkButton href="/sign-in" variant={token ? 'primary' : 'outline'} className="justify-self-start">{t('Sign in')}</LinkButton></div>
      ) : (
        <Form onSubmit={submit} className="mt-10 grid gap-5">
          {token ? <Field key="new" label={t('New password')} type="password" value={value} onChange={setValue} required autoFocus autoComplete="new-password" hint={t('At least {0} characters.', MINIMUM)} /> : <Field key="email" label={t('Your account’s email')} type="email" value={value} onChange={setValue} required autoFocus autoComplete="email" />}
          <Problem>{error}</Problem>
          <Button type="submit" size="lg" fullWidth isDisabled={busy || !ready}>{token ? t('Change the password') : t('Send me a link')}</Button>
          <p><Link href="/sign-in" className="underline underline-offset-4">{t('Back to sign in')}</Link></p>
        </Form>
      )}
    </Split>
  );
}

/** A click is required: some email readers open links on their own. */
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
        {!token ? <p>{t('This link is incomplete. Open it directly from the email you received.')}</p> : <p>{state === 'done' ? done.text : text}</p>}
        <Problem>{error}</Problem>
        <div className="flex flex-wrap gap-3">{token && state !== 'done' && <Button size="lg" isDisabled={state === 'busy'} onPress={run}>{action}</Button>}<LinkButton href={demo || state === 'done' ? '/app' : '/sign-in'} size="lg" variant={state === 'done' ? 'primary' : 'outline'}>{state === 'done' ? t('Go to home') : t('Not now')}</LinkButton></div>
      </div>
    </Split>
  );
}

export function VerifyEmail({ token }: { token: string | null }) {
  const { demo } = useSource();
  if (demo) return <Split><Title>{t('Verify your email')}</Title><Demo /></Split>;
  return <Confirm token={token} path="/auth/email/verify" title={t('Verify your email')} text={t('Confirm that this address is yours.')} action={t('It’s mine')} done={{ title: t('Address verified'), text: t('Your account is ready.') }} />;
}
export function Unsubscribe({ token }: { token: string | null }) {
  return <Confirm token={token} path="/reports/unsubscribe" title={t('Stop the reports?')} text={t('You won’t get reports by email any more. Your tracking continues.')} action={t('Stop sending me anything')} done={{ title: t('Stopped'), text: t('You can turn reports back on in your settings.') }} />;
}
