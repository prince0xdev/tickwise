import { type FormEvent, type ReactNode, useState } from 'react';
import { Button, Form, Input, Label, TextField } from '@heroui/react';
import { t } from '@tickwise/core';
import { Plus, Trash2 } from 'lucide-react';
import { normalizeSite, SUGGESTED } from './sites.ts';
import { Connect, type Engine, Logo, mount, Problem, useEngine } from './ui.tsx';

function Options() {
  const engine = useEngine();
  const { state, error, send } = engine;
  if (!state) return error ? <Problem>{error}</Problem> : null;
  const connected = state.status !== 'none' && state.status !== 'waiting';
  return (
    <div className="mx-auto grid max-w-3xl grid-cols-1 gap-5 px-5 py-8 sm:py-12">
      <header className="mb-3"><Logo /><h1 className="mt-8 text-4xl sm:text-5xl">{t('Tickwise dans ton navigateur')}</h1><p className="mt-3 max-w-[52ch] text-lg text-muted">{t('Tu choisis les sites à mesurer. Le navigateur ne laisse Tickwise voir aucun autre site.')}</p></header>
      {error && connected && <Problem>{error}</Problem>}
      <Card title={connected ? t('Connecté') : t('1. Connecte ton serveur')}>
        {connected
          ? <div className="flex flex-wrap items-center justify-between gap-4"><p className="mono [overflow-wrap:anywhere]">{state.server}</p><Button variant="outline" onPress={() => send({ type: 'disconnect' })}>{t('Déconnecter')}</Button></div>
          : <div className="max-w-md"><Connect engine={engine} /></div>}
      </Card>
      <Sites engine={engine} title={connected ? t('Sites mesurés') : t('2. Choisis tes sites')} />
      <Card title={t('Ce qui part de ton navigateur')}>
        <ul className="grid list-disc gap-1.5 pl-5"><li>{t('Le nom du site de ta liste, et l’heure.')}</li><li>{t('Le nom du projet, sur GitHub, GitLab, Bitbucket et Codeberg.')}</li><li>{t('Le nom du navigateur, et celui de l’ordinateur si tu l’écris.')}</li></ul>
        <p className="mt-4">{t('Jamais l’adresse complète, le titre, le contenu de la page, ta navigation privée ou un site hors de ta liste. Le masquage réglé dans ton compte s’applique ici, avant l’envoi.')}</p>
        <h3 className="mb-2 mt-7 text-lg">{t('Derniers envois, mot pour mot')}</h3>
        {state.sent.length ? <pre tabIndex={0} className="mono max-h-80 overflow-auto rounded-xl bg-frame p-4 text-[0.8125rem] leading-relaxed">{JSON.stringify(state.sent.flatMap((batch) => batch.heartbeats), null, 2)}</pre> : <p className="text-muted">{t('Rien n’est encore parti.')}</p>}
      </Card>
      {connected && <Machine key={state.machine} engine={engine} />}
    </div>
  );
}

const Card = ({ title, children }: { title: string; children: ReactNode }) => <section className="min-w-0 rounded-3xl border border-border bg-white p-6 sm:p-7"><h2 className="mb-5 text-xl">{title}</h2>{children}</section>;

function Sites({ engine: { state, send, ask }, title }: { engine: Engine; title: string }) {
  const [address, setAddress] = useState('');
  const { sites, blocked } = state!;
  const site = normalizeSite(address);
  const left = SUGGESTED.filter((item) => !sites.includes(item));
  const add = (event: FormEvent) => { event.preventDefault(); if (site) void ask({ type: 'site', sites: [site] }).then((done) => { if (done) setAddress(''); }); };
  return (
    <Card title={title}>
      {sites.length > 0 ? (
        <ul className="mb-6 divide-y divide-border">{sites.map((item) => (
          <li key={item} className="flex min-h-14 items-center gap-3"><span className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">{item}</span>
            {blocked.includes(item) && <Button size="sm" variant="outline" onPress={() => ask({ type: 'site', sites: [item] })}>{t('Autoriser à nouveau')}</Button>}
            <Button isIconOnly size="sm" variant="ghost" aria-label={t('Retirer {0}', item)} onPress={() => send({ type: 'removeSite', site: item })}><Trash2 size={17} /></Button>
          </li>
        ))}</ul>
      ) : <p className="mb-6 text-muted">{t('Aucun site pour l’instant. Rien n’est mesuré tant que la liste est vide.')}</p>}
      {left.length > 0 && <div className="mb-6"><p className="mb-2.5 text-sm font-medium text-muted">{t('Souvent utiles')}</p><div className="flex flex-wrap gap-2">{left.map((item) => <Button key={item} size="sm" variant="outline" onPress={() => ask({ type: 'site', sites: [item] })}><Plus size={15} aria-hidden="true" />{item}</Button>)}</div></div>}
      <Form onSubmit={add} className="flex items-end gap-2">
        <TextField value={address} onChange={setAddress} fullWidth autoComplete="off"><Label>{t('Ajouter un site')}</Label><Input placeholder="docs.example.com" spellCheck={false} /></TextField>
        <Button type="submit" className="h-11" isDisabled={!site}>{t('Ajouter')}</Button>
      </Form>
    </Card>
  );
}

function Machine({ engine: { state, send } }: { engine: Engine }) {
  const [name, setName] = useState(state!.machine);
  return (
    <Card title={t('Cet ordinateur')}>
      <Form onSubmit={(event: FormEvent) => { event.preventDefault(); void send({ type: 'machine', name }); }} className="flex items-end gap-2">
        <TextField value={name} onChange={setName} fullWidth autoComplete="off"><Label>{t('Nom, si tu veux séparer tes machines')}</Label><Input /></TextField>
        <Button type="submit" variant="outline" className="h-11" isDisabled={name.trim() === state!.machine}>{t('Enregistrer')}</Button>
      </Form>
    </Card>
  );
}

mount(<Options />);
