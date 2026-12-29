import { type FormEvent, type ReactNode, useCallback, useEffect, useState } from 'react';
import { Button, Form, I18nProvider, Input, Label, Switch, TextField } from '@heroui/react';
import { addEnglish, formatHour, isInsecure, localeTag, normalizeServer, pickLocale, readLocaleFrom, speakDuration, t, type TimelinePoint } from '@tickwise/core';
import { createRoot } from 'react-dom/client';
import { ENGLISH } from './english.ts';
import { originOf, serverOrigin } from './sites.ts';
import { type Answer, DEMO, type Message, type State, type Want } from './view.ts';

addEnglish(ENGLISH);
readLocaleFrom(() => pickLocale(chrome.i18n.getUILanguage()));

export function mount(page: ReactNode): void {
  document.documentElement.lang = localeTag().slice(0, 2);
  createRoot(document.getElementById('app')!).render(<I18nProvider locale={localeTag()}>{page}</I18nProvider>);
}

export interface Engine {
  state: State | null;
  error: string;
  send: (message: Message) => Promise<boolean>;
  /** Demande l'accord du navigateur, puis agit. À appeler directement dans un clic. */
  ask: (want: Want) => Promise<boolean>;
}

/** Parle au moteur de l'extension et suit ses changements. */
export function useEngine(): Engine {
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState('');
  const send = useCallback(async (message: Message) => {
    try {
      const answer = await chrome.runtime.sendMessage<Message, Answer>(message);
      if ('error' in answer) { setError(answer.error); return false; }
      setState(answer.state);
      return true;
    } catch { setError(t('Tickwise ne répond pas. Ferme cette fenêtre, puis rouvre-la.')); return false; }
  }, []);
  const ask = useCallback(async (want: Want) => {
    setError('');
    const origins = want.type === 'site' ? want.sites.map(originOf) : [serverOrigin(want.server)];
    void send({ type: 'want', want }); // Sans attendre : le navigateur exige que la demande parte dans le clic.
    const granted = await chrome.permissions.request({ origins }).catch((cause: unknown) => { setError(cause instanceof Error ? cause.message : String(cause)); return false; });
    return granted ? send({ type: 'go' }) : (await send({ type: 'forget' }), false);
  }, [send]);
  useEffect(() => {
    const listen = (message: { state?: State }) => { if (message.state) setState(message.state); };
    chrome.runtime.onMessage.addListener(listen);
    void send({ type: 'state' });
    return () => chrome.runtime.onMessage.removeListener(listen);
  }, [send]);
  return { state, error, send, ask };
}

export const Logo = () => <img src="logo.svg" alt="tickwise" width={886} height={118} className="h-[1.05rem] w-auto" />;
export const Problem = ({ children }: { children: ReactNode }) => <p role="alert" className="rounded-xl border border-danger bg-danger/5 px-3.5 py-2.5 text-[0.9375rem] font-medium">{children}</p>;

export function Toggle({ label, hint, selected, onChange }: { label: ReactNode; hint?: ReactNode; selected: boolean; onChange: (value: boolean) => void }) {
  return (
    <Switch isSelected={selected} onChange={onChange} className="toggle">
      <Switch.Content className="flex w-full items-center justify-between gap-4 text-left">
        <span className="min-w-0"><span className="block font-bold [overflow-wrap:anywhere]">{label}</span>{hint && <span className="mt-0.5 block text-sm font-normal text-muted">{hint}</span>}</span>
        <Switch.Control><Switch.Thumb /></Switch.Control>
      </Switch.Content>
    </Switch>
  );
}

/** Ta journée, heure par heure. Orange : toi. Bleu : tes agents. */
export function DayStrip({ points, timezone }: { points: readonly TimelinePoint[]; timezone: string }) {
  const hours = byHour(points, timezone);
  const top = Math.max(1, ...hours.flatMap((hour) => [hour.human, hour.agent]));
  return (
    <figure>
      <div className="flex h-14 items-end gap-[3px]" role="img" aria-label={hours.filter((hour) => hour.human || hour.agent).map((hour) => t('{0} : toi {1}, agents {2}', formatHour(hour.hour), speakDuration(hour.human), speakDuration(hour.agent))).join('. ') || t('Rien pour l’instant')}>
        {hours.map(({ hour, human, agent }) => (
          <span key={hour} className="flex h-full flex-1 items-end gap-px">
            <span className="rise w-[45%] rounded-t-[2px] bg-human" style={{ height: `${(human / top) * 100}%` }} /><span className="rise flex-1 rounded-t-[2px] bg-agent" style={{ height: `${(agent / top) * 100}%` }} />
          </span>
        ))}
      </div>
      <div aria-hidden="true" className="ruler h-2.5 rounded-b-md bg-human" />
      {hours.length > 0 && <figcaption className="mt-1.5 flex justify-between text-xs text-muted"><span>{formatHour(hours[0]!.hour)}</span><span className="flex gap-3"><span className="flex items-center gap-1.5"><i className="h-2.5 w-[3px] rounded-sm bg-human" />{t('Toi')}</span><span className="flex items-center gap-1.5"><i className="h-2.5 w-1.5 rounded-sm bg-agent" />{t('Agents')}</span></span><span>{formatHour(hours.at(-1)!.hour + 1)}</span></figcaption>}
    </figure>
  );
}

export function byHour(points: readonly TimelinePoint[], timeZone: string): { hour: number; human: number; agent: number }[] {
  const read = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' });
  const hours = new Map<number, { hour: number; human: number; agent: number }>();
  for (const point of points) {
    const hour = Number(read.format(new Date(point.start)));
    const sum = hours.get(hour) ?? { hour, human: 0, agent: 0 };
    sum.human += point.human_seconds; sum.agent += point.agent_seconds;
    hours.set(hour, sum);
  }
  return [...hours.values()];
}

/** Connexion par code, comme dans VS Code. Coller une clé reste possible. */
export function Connect({ engine: { state, ask, send, error } }: { engine: Engine }) {
  const [address, setAddress] = useState('');
  const [key, setKey] = useState('');
  const [withKey, setWithKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const server = normalizeServer(address);
  const exposed = server !== null && isInsecure(server);
  const run = async (want: Want) => { setBusy(true); await ask(want); setBusy(false); };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!server || busy) return;
    void run({ type: 'connect', server, key: withKey ? key.trim() : undefined });
  };
  if (state?.code) return (
    <div role="status" className="grid gap-4">
      <p>{t('Vérifie que ce code est le même sur le site, puis approuve.')}</p>
      <p className="mono rounded-xl bg-frame py-4 text-center text-2xl font-bold tracking-widest">{state.code}</p>
      <Button variant="outline" fullWidth onPress={() => send({ type: 'cancel' })}>{t('Annuler')}</Button>
    </div>
  );
  return (
    <Form onSubmit={submit} className="grid gap-4">
      <TextField value={address} onChange={setAddress} isRequired fullWidth autoComplete="url"><Label>{t('Adresse de ton serveur')}</Label><Input placeholder="https://tickwise.example.com" spellCheck={false} /></TextField>
      {withKey && <TextField type="password" value={key} onChange={setKey} isRequired fullWidth autoComplete="off"><Label>{t('Clé API')}</Label><Input placeholder="tw_…" /></TextField>}
      {exposed && <Problem>{t('Cette adresse n’est pas chiffrée. Ta clé passera en clair sur le réseau.')}</Problem>}
      {(error || state?.message) && <Problem>{error || state?.message}</Problem>}
      <Button type="submit" size="lg" fullWidth isDisabled={!server || busy || (withKey && !key.trim())}>{busy ? t('Connexion…') : exposed ? t('Continuer quand même') : t('Se connecter')}</Button>
      <div className="flex flex-wrap justify-between gap-2">
        <Button type="button" size="sm" variant="ghost" onPress={() => setWithKey(!withKey)}>{withKey ? t('Utiliser un code') : t('Coller une clé API')}</Button>
        <Button type="button" size="sm" variant="ghost" isDisabled={busy} onPress={() => void run({ type: 'connect', ...DEMO })}>{t('Essayer la démo')}</Button>
      </div>
    </Form>
  );
}
