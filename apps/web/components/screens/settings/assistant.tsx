'use client';

import { useState, useSyncExternalStore } from 'react';
import { Button, Form } from '@heroui/react';
import { ApiError, type AssistantProvider, formatDuration, t, words } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { Choice, Field, Snippet, useConfirm } from '../../forms';
import { useSource } from '../../providers';
import { attempt, LinkButton, Loaded, Panel } from '../../ui';

const PROVIDERS: Record<AssistantProvider['provider'], string> = words({ anthropic: 'Anthropic', openai: 'OpenAI', compatible: 'Serveur compatible, comme Ollama' });
const EXAMPLE = 'https://tickwise.example';
const TOOLS = words([['get_today', 'le temps et les coûts du jour'], ['get_summary', 'le total d’une période'], ['list_projects', 'tes projets'], ['get_ai_costs', 'les coûts par modèle ou par projet'], ['get_goals', 'tes objectifs et leur avancement']] as const);

export function AssistantSettings() {
  const state = useData('provider', async (source) => ({ provider: await source.request<AssistantProvider>('GET', '/assistant/provider').catch((cause: unknown) => { if (cause instanceof ApiError && cause.status === 404) return null; throw cause; }) }));
  return (
    <div className="grid gap-5">
      <Loaded state={state}>{({ provider }) => <Provider key={provider ? `${provider.provider}-${provider.model}-${provider.key_hint}` : 'aucun'} current={provider} reload={state.reload} />}</Loaded>
      <Mcp />
    </div>
  );
}

function Provider({ current, reload }: { current: AssistantProvider | null; reload: () => void }) {
  const { source } = useSource();
  const [provider, setProvider] = useState<AssistantProvider['provider']>(current?.provider ?? 'anthropic');
  const [model, setModel] = useState(current?.model ?? '');
  const [url, setUrl] = useState(current?.base_url ?? '');
  const [key, setKey] = useState('');
  const { ask, dialog } = useConfirm();
  const known = current?.provider === provider && current.key_hint;
  const ready = model.trim() !== '' && (provider === 'compatible' ? url.trim() !== '' : Boolean(key || known));
  const save = () => attempt(async () => {
    await source.request('PUT', '/assistant/provider', { body: { provider, model: model.trim(), base_url: provider === 'compatible' ? url.trim() : null, ...(key && { api_key: key }) } });
    setKey('');
    reload();
  }, t('Modèle enregistré'));
  return (
    <Panel title={t('Le modèle qui te répond')} hint={t('L’assistant reçoit ta question et des statistiques. Jamais ton code.')}>
      <Form className="grid gap-5 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); if (ready) void save(); }}>
        <Choice label={t('Fournisseur')} value={provider} options={PROVIDERS} onChange={setProvider} />
        <Field label={t('Nom du modèle')} value={model} onChange={setModel} required mono hint={t('Le nom exact donné par ton fournisseur.')} autoComplete="off" />
        {provider === 'compatible' && <Field label={t('Adresse du serveur')} value={url} onChange={setUrl} type="url" required mono placeholder="http://localhost:11434/v1" />}
        <Field label={provider === 'compatible' ? t('Clé, si ton serveur en demande une') : t('Clé API')} type="password" value={key} onChange={setKey} autoComplete="new-password" hint={known ? t('Une clé est enregistrée, elle finit par {0}. Laisse vide pour la garder.', current.key_hint!.replace(/^…/, '')) : t('Elle est chiffrée sur le serveur et n’est plus jamais affichée.')} />
        <div className="flex flex-wrap gap-3 sm:col-span-2"><Button type="submit" isDisabled={!ready}>{t('Enregistrer')}</Button>{current && <Button variant="ghost" onPress={() => ask({ title: t('Retirer ce modèle ?'), text: t('La clé est effacée du serveur. L’assistant ne répondra plus tant que tu n’en choisis pas un autre.'), action: t('Retirer'), done: t('Modèle retiré'), run: async () => { await source.request('DELETE', '/assistant/provider'); reload(); } })}>{t('Retirer')}</Button>}</div>
      </Form>
      {dialog}
    </Panel>
  );
}

function Mcp() {
  const { source, demo } = useSource();
  const [test, setTest] = useState<string | null>(null);
  // Le serveur ne connaît pas l'adresse du navigateur : elle arrive après le premier affichage.
  const here = useSyncExternalStore(() => () => {}, () => window.location.origin, () => EXAMPLE);
  const origin = demo ? EXAMPLE : here;
  const address = `${origin}/api/mcp`;
  const check = async () => { await attempt(async () => { const { totals } = await source.today(); setTest(t('Tes chiffres se lisent bien : {0} de code aujourd’hui.', formatDuration(totals.human_seconds))); }); };
  return (
    <Panel index={1} title={t('Donner tes chiffres à ton agent')} hint={t('Tickwise parle MCP, en lecture seule. Ton agent peut lire ton temps, jamais l’écrire.')}>
      <ol className="grid gap-6">
        <li className="grid gap-3"><p><strong>1.</strong>{t(' Crée une clé en lecture seule.')}</p><LinkButton href="/app/reglages/acces" variant="outline" className="justify-self-start">{t('Créer une clé')}</LinkButton></li>
        <li className="grid gap-3"><p><strong>2.</strong>{t(' Ajoute ce serveur à ton agent, avec ta clé à la place de ')}<code className="mono">{t('TA_CLE')}</code>.</p><Snippet label={t('Copier la configuration')} text={JSON.stringify({ mcpServers: { tickwise: { type: 'http', url: address, headers: { Authorization: `Bearer ${t('TA_CLE')}` } } } }, null, 2)} /></li>
      </ol>
      <h3 className="mt-7 text-base">{t('Ce qu’il peut demander')}</h3>
      <dl className="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-[auto_1fr]">{TOOLS.map(([name, text]) => <div key={name} className="contents"><dt className="mono text-sm font-bold sm:py-0.5">{name}</dt><dd className="text-muted max-sm:mb-2">{text}</dd></div>)}</dl>
      <div className="mt-6 flex flex-wrap items-center gap-4"><Button variant="outline" size="sm" onPress={check}>{t('Vérifier que mes chiffres répondent')}</Button>{test && <p role="status" className="text-sm">{test}</p>}</div>
      <p className="mt-4 text-sm text-muted">{t('L’adresse est celle de ton serveur Tickwise. Si l’API a son propre domaine, remplace le début.')}</p>
    </Panel>
  );
}
