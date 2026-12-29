import { useEffect, useState } from 'react';
import { Button } from '@heroui/react';
import { formatDuration, t } from '@tickwise/core';
import { ArrowUpRight, Pause, Play, Settings2 } from 'lucide-react';
import { measuredSite, normalizeSite, visitOf } from './sites.ts';
import { Connect, DayStrip, type Engine, Logo, mount, Problem, Toggle, useEngine } from './ui.tsx';

/** L'adresse de l'onglet affiché, lue seulement parce que tu as cliqué sur l'icône. */
function useTab(): string {
  const [address, setAddress] = useState('');
  useEffect(() => { void chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => setAddress(tab?.incognito ? '' : tab?.url ?? '')); }, []);
  return address;
}

function Popup() {
  const engine = useEngine();
  const { state, send } = engine;
  if (!state) return <div className="h-40 bg-frame">{engine.error && <Problem>{engine.error}</Problem>}</div>;
  const connected = state.status !== 'none' && state.status !== 'waiting';
  const day = state.snapshot?.today;
  return (
    <>
      <header className="rounded-b-3xl bg-frame px-5 pb-5 pt-4">
        <div className="flex h-9 items-center gap-1">
          <Logo /><span className="flex-1" />
          {connected && <Button isIconOnly size="sm" variant="ghost" aria-label={state.paused ? t('Reprendre') : t('Mettre en pause')} onPress={() => send({ type: 'pause', paused: !state.paused })}>{state.paused ? <Play size={17} /> : <Pause size={17} />}</Button>}
          <Button isIconOnly size="sm" variant="ghost" aria-label={t('Réglages')} onPress={() => { void chrome.runtime.openOptionsPage(); window.close(); }}><Settings2 size={17} /></Button>
        </div>
        {connected && (
          <div className="mt-4">
            <p className="text-sm text-muted">{state.paused ? t('En pause, rien n’est mesuré') : t('Ton temps aujourd’hui')}</p>
            <p className="mb-4 mt-1 text-[2.75rem] font-extrabold leading-none tracking-[-0.045em]">{day ? formatDuration(day.totals.human_seconds) : '–'}</p>
            {day && state.snapshot && <DayStrip points={day.hours} timezone={state.snapshot.timezone} />}
          </div>
        )}
        {!connected && <h1 className="mt-4 text-2xl">{state.code ? t('Approuve ce navigateur') : t('Mesure aussi ton travail dans le navigateur')}</h1>}
      </header>
      <main className="grid gap-5 px-5 py-5">
        {connected ? <Connected engine={engine} /> : <Connect engine={engine} />}
      </main>
    </>
  );
}

function Connected({ engine: { state: maybe, send, ask, error } }: { engine: Engine }) {
  const state = maybe!;
  const address = useTab();
  const host = /^https?:/.test(address) ? normalizeSite(address) : null;
  const listed = host && measuredSite(host, state.sites);
  const on = Boolean(listed) && !state.blocked.includes(listed!);
  const visit = on ? visitOf(address, state.sites) : null;
  const projects = (state.snapshot?.today.projects ?? []).filter((item) => item.human_seconds > 0).slice(0, 3);
  const failed = state.status === 'offline' || state.status === 'auth' || state.status === 'error';
  return (
    <>
      {error && <Problem>{error}</Problem>}
      {failed && <div role="status" className="rounded-xl border border-border p-3.5"><p className="font-bold">{state.status === 'auth' ? t('Ta clé n’est plus acceptée') : t('Le serveur ne répond pas bien')}</p><p className="mt-0.5 text-sm text-muted">{state.message} {t('Rien n’est perdu, tout attend ici.')}</p><Button size="sm" variant="outline" className="mt-3" onPress={() => send({ type: 'refresh' })}>{t('Réessayer')}</Button></div>}
      <section aria-label={t('Site affiché')} className="rounded-2xl border border-border p-4">
        {host ? <Toggle label={listed ?? host} selected={on} onChange={(value) => void (value ? ask({ type: 'site', sites: [listed ?? host] }) : send({ type: 'removeSite', site: listed! }))}
          hint={visit?.project ? t('Mesuré dans {0}', visit.project) : on ? t('Mesuré quand tu es dessus') : t('Pas mesuré')} />
          : <p className="text-muted">{t('Cette page ne peut pas être mesurée.')}</p>}
      </section>
      {state.snapshot && (
        <section>
          <div className="flex items-baseline justify-between gap-3"><h2 className="text-base">{t('Aujourd’hui')}</h2><p className="text-sm text-muted">{t('{0} dans {1}', formatDuration(state.snapshot.here), state.browser)}</p></div>
          {projects.length > 0
            ? <ul className="mt-2 divide-y divide-border">{projects.map((item) => <li key={item.key} className="flex justify-between gap-4 py-2.5"><span className="truncate font-medium">{item.label}</span><span className="shrink-0 font-bold">{formatDuration(item.human_seconds)}</span></li>)}</ul>
            : <p className="mt-2 text-muted">{t('Ouvre un site de ta liste, ton temps s’affichera ici.')}</p>}
        </section>
      )}
      <footer className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">{state.pending ? t('{0} envoi{1} en attente', state.pending, state.pending > 1 ? 's' : '') : t('Tout est envoyé')}</p>
        <Button size="sm" variant="outline" onPress={() => { void chrome.tabs.create({ url: `${state.site || state.server}/app` }); window.close(); }}>{t('Ouvrir Tickwise')}<ArrowUpRight size={16} aria-hidden="true" /></Button>
      </footer>
    </>
  );
}

mount(<Popup />);
