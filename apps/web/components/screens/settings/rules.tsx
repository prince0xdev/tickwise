'use client';

import { useEffect, useState } from 'react';
import { Button, Switch } from '@heroui/react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { localeTag, type Category, CATEGORY_NAMES, formatDuration, type Job, type Rule, type RuleField, type RuleInput, type RulePreview, ruleProblem, type RuleTarget, t, words } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { useJob } from '@/lib/use-job';
import { Choice, Field, FormDialog, useConfirm } from '../../forms';
import { useSource } from '../../providers';
import { attempt, Empty, Loaded, Panel } from '../../ui';
import { JobState } from './data';

const FIELDS: Record<RuleField, string> = words({ entity: 'Le chemin du fichier', project: 'Le projet', branch: 'La branche', language: 'Le langage', category: 'L’activité', editor: 'L’éditeur' });
const OPERATORS: Record<RuleInput['operator'], string> = words({ contains: 'contient', starts_with: 'commence par', equals: 'est exactement', regex: 'suit l’expression régulière' });
const TARGETS: Record<RuleTarget, string> = words({ project: 'le projet', language: 'le langage', category: 'l’activité', branch: 'la branche' });
const ACTIONS = words({ set: 'Changer une valeur', exclude: 'Ne pas compter' } as const);
const shownValue = (field: string | null, value: string | null) => (field === 'category' ? CATEGORY_NAMES[value as Category] ?? value : value) ?? 'rien';

export function RuleSettings() {
  const { source, demo } = useSource();
  const state = useData('rules', (api) => api.list<Rule>('/rules'));
  const [creating, setCreating] = useState(false);
  const { ask, dialog } = useConfirm();
  const { job, busy, watch } = useJob();
  const patch = async (rule: Rule, body: Partial<Rule>) => { if (await attempt(() => source.request('PATCH', `/rules/${rule.id}`, { body }))) state.reload(); };
  const swap = async (rules: Rule[], index: number, step: number) => {
    const a = rules[index]!, b = rules[index + step]!;
    if (await attempt(async () => { await source.request('PATCH', `/rules/${a.id}`, { body: { position: b.position } }); await source.request('PATCH', `/rules/${b.id}`, { body: { position: a.position } }); })) state.reload();
  };
  return (
    <>
      <Loaded state={state}>
        {(rules) => (
          <div className="grid gap-5">
            <Panel title={t('Tes règles')} hint={t('Appliquées de haut en bas à chaque nouvelle activité.')} action={<Button size="sm" onPress={() => setCreating(true)}><Plus size={16} aria-hidden="true" />{t('Nouvelle règle')}</Button>}>
              {rules.length ? (
                <ol className="divide-y divide-border">
                  {rules.map((rule, index) => (
                    <li key={rule.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4 first:pt-0 last:pb-0">
                      <span className="flex flex-col"><Button isIconOnly variant="ghost" size="sm" className="!h-7 !min-h-7" isDisabled={index === 0} aria-label={t('Monter la règle {0}', index + 1)} onPress={() => swap(rules, index, -1)}><ArrowUp size={16} aria-hidden="true" /></Button><Button isIconOnly variant="ghost" size="sm" className="!h-7 !min-h-7" isDisabled={index === rules.length - 1} aria-label={t('Descendre la règle {0}', index + 1)} onPress={() => swap(rules, index, 1)}><ArrowDown size={16} aria-hidden="true" /></Button></span>
                      <p className={`min-w-0 flex-1 basis-56 leading-relaxed ${rule.enabled ? '' : 'text-muted'}`}><Sentence rule={rule} /></p>
                      <div className="flex items-center gap-3">
                        <Switch isSelected={rule.enabled} onChange={(enabled) => patch(rule, { enabled })} aria-label={t('Règle {0} active', index + 1)}><Switch.Control><Switch.Thumb /></Switch.Control></Switch>
                        <Button isIconOnly variant="ghost" size="sm" aria-label={t('Supprimer la règle {0}', index + 1)} onPress={() => ask({ title: t('Supprimer cette règle ?'), text: t('Elle ne changera plus rien. L’historique déjà corrigé reste comme il est.'), action: t('Supprimer'), done: t('Règle supprimée'), run: async () => { await source.request('DELETE', `/rules/${rule.id}`); state.reload(); } })}><Trash2 size={17} aria-hidden="true" /></Button>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : <Empty title={t('Aucune règle.')} action={<Button onPress={() => setCreating(true)}>{t('Écrire la première')}</Button>}>{t('Un dossier compte dans le mauvais projet ? Une règle le range à ta place.')}</Empty>}
            </Panel>
            {rules.some((rule) => rule.enabled) && (
              <Panel index={1} title={t('Corriger aussi le passé')} hint={t('Une règle ne touche que la suite. Tu peux l’appliquer à tout ton historique.')}>
                {job && <div className="mb-4"><JobState job={job} done={demo ? t('Terminé. En démonstration, l’historique ne change pas.') : t('Terminé. Ton historique suit tes règles.')} /></div>}
                <Button variant="outline" isDisabled={busy} onPress={() => ask({ title: t('Appliquer tes règles au passé ?'), text: t('Les anciennes valeurs sont remplacées, et l’activité exclue est effacée. Exporte tes données avant si tu as un doute.'), action: t('Appliquer'), run: async () => watch(await source.request<Job>('POST', '/rules/apply', { body: {} })) })}>{t('Appliquer à l’historique')}</Button>
              </Panel>
            )}
          </div>
        )}
      </Loaded>
      {dialog}
      {creating && <NewRule onClose={() => setCreating(false)} onCreated={state.reload} />}
    </>
  );
}

const Word = ({ children }: { children: React.ReactNode }) => <code className="mono rounded-md bg-default box-decoration-clone px-1.5 py-0.5 text-sm font-bold">{children}</code>;
function Sentence({ rule }: { rule: Rule }) {
  return <>{t('Si {0} {1} ', FIELDS[rule.field].replace(/^L/, 'l'), OPERATORS[rule.operator])}<Word>{rule.field === 'category' ? shownValue('category', rule.value) : rule.value}</Word>, {rule.action === 'exclude' ? <strong>{t('ne pas compter')}</strong> : <>{t('alors {0} devient ', TARGETS[rule.target_field!])}<Word>{shownValue(rule.target_field, rule.target_value)}</Word></>}.</>;
}

/** L'effet est montré pendant que tu écris, avant d'enregistrer quoi que ce soit. */
function NewRule({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const { source } = useSource();
  const [field, setField] = useState<RuleField>('entity');
  const [operator, setOperator] = useState<RuleInput['operator']>('contains');
  const [value, setValue] = useState('');
  const [action, setAction] = useState<RuleInput['action']>('set');
  const [target, setTarget] = useState<RuleTarget>('project');
  const [result, setResult] = useState('');
  const [preview, setPreview] = useState<{ key: string; value?: RulePreview; error?: string }>({ key: '' });
  const rule: RuleInput = { field, operator, value, action, target_field: action === 'set' ? target : null, target_value: action === 'set' ? result : null };
  const problem = ruleProblem(rule);
  const key = JSON.stringify(rule);

  useEffect(() => {
    if (problem) return;
    let current = true;
    const timer = setTimeout(() => {
      source.request<RulePreview>('POST', '/rules/preview', { body: JSON.parse(key) }).then(
        (found) => current && setPreview({ key, value: found }), (cause: unknown) => current && setPreview({ key, error: cause instanceof Error ? cause.message : t('L’aperçu n’a pas répondu.') }));
    }, 350);
    return () => { current = false; clearTimeout(timer); };
  }, [key, problem, source]);

  const categories = Object.fromEntries(Object.entries(CATEGORY_NAMES)) as Record<Category, string>;
  const fresh = !problem && preview.key === key;
  return (
    <FormDialog open onClose={onClose} title={t('Nouvelle règle')} submit={t('Ajouter la règle')} done={t('Règle ajoutée')} size="lg" ready={!problem} onSubmit={async () => { await source.request('POST', '/rules', { body: rule }); onCreated(); }}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Choice label={t('Quand')} value={field} options={FIELDS} onChange={(next) => { setField(next); setValue(next === 'category' ? 'coding' : ''); if (next === 'category') setOperator('equals'); }} />
        <Choice label={t('Condition')} value={operator} options={OPERATORS} onChange={setOperator} />
        {field === 'category' ? <Choice label={t('Valeur')} value={value as Category} options={categories} onChange={setValue} /> : <Field label={t('Valeur')} value={value} onChange={setValue} mono autoFocus placeholder="clients/acme" error={value && operator === 'regex' ? ruleProblem({ ...rule, action: 'exclude' }) ?? undefined : undefined} />}
        <Choice label={t('Alors')} value={action} options={ACTIONS} onChange={setAction} />
        {action === 'set' && <><Choice label={t('Changer')} value={target} options={TARGETS} onChange={(next) => { setTarget(next); setResult(next === 'category' ? 'writing_tests' : ''); }} />
          {target === 'category' ? <Choice label={t('Nouvelle valeur')} value={result as Category} options={categories} onChange={setResult} /> : <Field label={t('Nouvelle valeur')} value={result} onChange={setResult} placeholder="acme" />}</>}
      </div>
      <section aria-live="polite" aria-label={t('Aperçu')} className="min-h-32 rounded-2xl bg-surface-secondary p-5">
        <h3 className="text-base">{t('Ce que ça changerait')}</h3>
        {problem ? <p className="mt-2 text-muted">{t('Complète la règle pour voir son effet.')}</p> : !fresh ? <p className="mt-2 text-muted">{t('Calcul en cours…')}</p> : preview.error ? <p className="mt-2 font-semibold text-danger">{preview.error}</p> : preview.value && (
          preview.value.matched_heartbeats === 0 ? <p className="mt-2 text-muted">{t('Rien dans ton historique ne correspond.')}</p> : (
            <>
              <p className="mt-2"><strong>{formatDuration(preview.value.seconds_affected)}</strong>{t(' d’activité, soit {0} signes.', preview.value.matched_heartbeats.toLocaleString(localeTag()))}</p>
              <ul className="mt-3 grid gap-2.5">{preview.value.samples.map((sample) => <li key={sample.entity} className="text-sm"><code className="mono [overflow-wrap:anywhere]">{sample.entity}</code><span className="mt-0.5 block text-muted">{action === 'exclude' ? t('ne compte plus') : <>{t('{0} devient ', shownValue(target, sample.before))}<strong className="text-foreground">{shownValue(target, sample.after)}</strong></>}</span></li>)}</ul>
            </>
          ))}
      </section>
    </FormDialog>
  );
}
