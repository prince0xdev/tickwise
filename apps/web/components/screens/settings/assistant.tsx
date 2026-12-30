'use client';

import { useState, useSyncExternalStore } from 'react';
import { Button, Form } from '@heroui/react';
import { ApiError, type AssistantProvider, formatDuration, t, words } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { Choice, Field, Snippet, useConfirm } from '../../forms';
import { useSource } from '../../providers';
import { attempt, LinkButton, Loaded, Panel } from '../../ui';

const PROVIDERS: Record<AssistantProvider['provider'], string> = words({ anthropic: 'Anthropic', openai: 'OpenAI', compatible: 'Compatible server, such as Ollama' });
const EXAMPLE = 'https://tickwise.example';
const TOOLS = words([['get_today', 'today’s time and costs'], ['get_summary', 'the total for a period'], ['list_projects', 'your projects'], ['get_ai_costs', 'costs by model or by project'], ['get_goals', 'your goals and their progress']] as const);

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
  }, t('Model saved'));
  return (
    <Panel title={t('The model that answers you')} hint={t('The assistant gets your question and statistics. Never your code.')}>
      <Form className="grid gap-5 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); if (ready) void save(); }}>
        <Choice label={t('Provider')} value={provider} options={PROVIDERS} onChange={setProvider} />
        <Field label={t('Model name')} value={model} onChange={setModel} required mono hint={t('The exact name your provider gives.')} autoComplete="off" />
        {provider === 'compatible' && <Field label={t('Server address')} value={url} onChange={setUrl} type="url" required mono placeholder="http://localhost:11434/v1" />}
        <Field label={provider === 'compatible' ? t('Key, if your server asks for one') : t('API key')} type="password" value={key} onChange={setKey} autoComplete="new-password" hint={known ? t('A key is saved, ending in {0}. Leave empty to keep it.', current.key_hint!.replace(/^…/, '')) : t('It’s encrypted on the server and never shown again.')} />
        <div className="flex flex-wrap gap-3 sm:col-span-2"><Button type="submit" isDisabled={!ready}>{t('Save')}</Button>{current && <Button variant="ghost" onPress={() => ask({ title: t('Remove this model?'), text: t('The key is erased from the server. The assistant won’t answer until you choose another one.'), action: t('Remove'), done: t('Model removed'), run: async () => { await source.request('DELETE', '/assistant/provider'); reload(); } })}>{t('Remove')}</Button>}</div>
      </Form>
      {dialog}
    </Panel>
  );
}

function Mcp() {
  const { source, demo } = useSource();
  const [test, setTest] = useState<string | null>(null);
  // The server doesn't know the browser's address: it comes after the first display.
  const here = useSyncExternalStore(() => () => {}, () => window.location.origin, () => EXAMPLE);
  const origin = demo ? EXAMPLE : here;
  const address = `${origin}/api/mcp`;
  const check = async () => { await attempt(async () => { const { totals } = await source.today(); setTest(t('Your numbers can be read: {0} of coding today.', formatDuration(totals.human_seconds))); }); };
  return (
    <Panel index={1} title={t('Give your agent your numbers')} hint={t('Tickwise speaks MCP, read only. Your agent can read your time, never write it.')}>
      <ol className="grid gap-6">
        <li className="grid gap-3"><p><strong>1.</strong>{t(' Create a read-only key.')}</p><LinkButton href="/app/settings/access" variant="outline" className="justify-self-start">{t('Create a key')}</LinkButton></li>
        <li className="grid gap-3"><p><strong>2.</strong>{t(' Add this server to your agent, with your key in place of ')}<code className="mono">{t('YOUR_KEY')}</code>.</p><Snippet label={t('Copy the configuration')} text={JSON.stringify({ mcpServers: { tickwise: { type: 'http', url: address, headers: { Authorization: `Bearer ${t('YOUR_KEY')}` } } } }, null, 2)} /></li>
      </ol>
      <h3 className="mt-7 text-base">{t('What it can ask for')}</h3>
      <dl className="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-[auto_1fr]">{TOOLS.map(([name, text]) => <div key={name} className="contents"><dt className="mono text-sm font-bold sm:py-0.5">{name}</dt><dd className="text-muted max-sm:mb-2">{text}</dd></div>)}</dl>
      <div className="mt-6 flex flex-wrap items-center gap-4"><Button variant="outline" size="sm" onPress={check}>{t('Check that my numbers answer')}</Button>{test && <p role="status" className="text-sm">{test}</p>}</div>
      <p className="mt-4 text-sm text-muted">{t('This is the address of your Tickwise server. If the API has its own domain, replace the beginning.')}</p>
    </Panel>
  );
}
