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

const FIELDS: Record<RuleField, string> = words({ entity: 'The file path', project: 'The project', branch: 'The branch', language: 'The language', category: 'The activity', editor: 'The editor' });
const OPERATORS: Record<RuleInput['operator'], string> = words({ contains: 'contains', starts_with: 'starts with', equals: 'is exactly', regex: 'matches the regular expression' });
const TARGETS: Record<RuleTarget, string> = words({ project: 'the project', language: 'the language', category: 'the activity', branch: 'the branch' });
const ACTIONS = words({ set: 'Change a value', exclude: 'Don’t count it' } as const);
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
            <Panel title={t('Your rules')} hint={t('Applied from top to bottom to each new activity.')} action={<Button size="sm" onPress={() => setCreating(true)}><Plus size={16} aria-hidden="true" />{t('New rule')}</Button>}>
              {rules.length ? (
                <ol className="divide-y divide-border">
                  {rules.map((rule, index) => (
                    <li key={rule.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4 first:pt-0 last:pb-0">
                      <span className="flex flex-col"><Button isIconOnly variant="ghost" size="sm" className="!h-7 !min-h-7" isDisabled={index === 0} aria-label={t('Move rule {0} up', index + 1)} onPress={() => swap(rules, index, -1)}><ArrowUp size={16} aria-hidden="true" /></Button><Button isIconOnly variant="ghost" size="sm" className="!h-7 !min-h-7" isDisabled={index === rules.length - 1} aria-label={t('Move rule {0} down', index + 1)} onPress={() => swap(rules, index, 1)}><ArrowDown size={16} aria-hidden="true" /></Button></span>
                      <p className={`min-w-0 flex-1 basis-56 leading-relaxed ${rule.enabled ? '' : 'text-muted'}`}><Sentence rule={rule} /></p>
                      <div className="flex items-center gap-3">
                        <Switch isSelected={rule.enabled} onChange={(enabled) => patch(rule, { enabled })} aria-label={t('Rule {0} active', index + 1)}><Switch.Control><Switch.Thumb /></Switch.Control></Switch>
                        <Button isIconOnly variant="ghost" size="sm" aria-label={t('Delete rule {0}', index + 1)} onPress={() => ask({ title: t('Delete this rule?'), text: t('It won’t change anything more. History that’s already corrected stays as it is.'), action: t('Delete'), done: t('Rule deleted'), run: async () => { await source.request('DELETE', `/rules/${rule.id}`); state.reload(); } })}><Trash2 size={17} aria-hidden="true" /></Button>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : <Empty title={t('No rules.')} action={<Button onPress={() => setCreating(true)}>{t('Write the first one')}</Button>}>{t('Is a folder counted in the wrong project? A rule sorts it for you.')}</Empty>}
            </Panel>
            {rules.some((rule) => rule.enabled) && (
              <Panel index={1} title={t('Correct the past too')} hint={t('A rule only affects what comes next. You can apply it to your whole history.')}>
                {job && <div className="mb-4"><JobState job={job} done={demo ? t('Done. In the demo, history doesn’t change.') : t('Done. Your history follows your rules.')} /></div>}
                <Button variant="outline" isDisabled={busy} onPress={() => ask({ title: t('Apply your rules to the past?'), text: t('Old values are replaced, and excluded activity is erased. Export your data first if you’re unsure.'), action: t('Apply'), run: async () => watch(await source.request<Job>('POST', '/rules/apply', { body: {} })) })}>{t('Apply to history')}</Button>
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
  return <>{t('If {0} {1} ', FIELDS[rule.field].replace(/^L/, 'l'), OPERATORS[rule.operator])}<Word>{rule.field === 'category' ? shownValue('category', rule.value) : rule.value}</Word>, {rule.action === 'exclude' ? <strong>{t('don’t count it')}</strong> : <>{t('then {0} becomes ', TARGETS[rule.target_field!])}<Word>{shownValue(rule.target_field, rule.target_value)}</Word></>}.</>;
}

/** The effect shows while you type, before anything is saved. */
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
        (found) => current && setPreview({ key, value: found }), (cause: unknown) => current && setPreview({ key, error: cause instanceof Error ? cause.message : t('The preview didn’t answer.') }));
    }, 350);
    return () => { current = false; clearTimeout(timer); };
  }, [key, problem, source]);

  const categories = Object.fromEntries(Object.entries(CATEGORY_NAMES)) as Record<Category, string>;
  const fresh = !problem && preview.key === key;
  return (
    <FormDialog open onClose={onClose} title={t('New rule')} submit={t('Add the rule')} done={t('Rule added')} size="lg" ready={!problem} onSubmit={async () => { await source.request('POST', '/rules', { body: rule }); onCreated(); }}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Choice label={t('When')} value={field} options={FIELDS} onChange={(next) => { setField(next); setValue(next === 'category' ? 'coding' : ''); if (next === 'category') setOperator('equals'); }} />
        <Choice label={t('Condition')} value={operator} options={OPERATORS} onChange={setOperator} />
        {field === 'category' ? <Choice label={t('Value')} value={value as Category} options={categories} onChange={setValue} /> : <Field label={t('Value')} value={value} onChange={setValue} mono autoFocus placeholder="clients/acme" error={value && operator === 'regex' ? ruleProblem({ ...rule, action: 'exclude' }) ?? undefined : undefined} />}
        <Choice label={t('Then')} value={action} options={ACTIONS} onChange={setAction} />
        {action === 'set' && <><Choice label={t('Change')} value={target} options={TARGETS} onChange={(next) => { setTarget(next); setResult(next === 'category' ? 'writing_tests' : ''); }} />
          {target === 'category' ? <Choice label={t('New value')} value={result as Category} options={categories} onChange={setResult} /> : <Field label={t('New value')} value={result} onChange={setResult} placeholder="acme" />}</>}
      </div>
      <section aria-live="polite" aria-label={t('Preview')} className="min-h-32 rounded-2xl bg-surface-secondary p-5">
        <h3 className="text-base">{t('What it would change')}</h3>
        {problem ? <p className="mt-2 text-muted">{t('Complete the rule to see its effect.')}</p> : !fresh ? <p className="mt-2 text-muted">{t('Working it out…')}</p> : preview.error ? <p className="mt-2 font-semibold text-danger">{preview.error}</p> : preview.value && (
          preview.value.matched_heartbeats === 0 ? <p className="mt-2 text-muted">{t('Nothing in your history matches.')}</p> : (
            <>
              <p className="mt-2"><strong>{formatDuration(preview.value.seconds_affected)}</strong>{t(' of activity, from {0} signals.', preview.value.matched_heartbeats.toLocaleString(localeTag()))}</p>
              <ul className="mt-3 grid gap-2.5">{preview.value.samples.map((sample) => <li key={sample.entity} className="text-sm"><code className="mono [overflow-wrap:anywhere]">{sample.entity}</code><span className="mt-0.5 block text-muted">{action === 'exclude' ? t('no longer counts') : <>{t('{0} becomes ', shownValue(target, sample.before))}<strong className="text-foreground">{shownValue(target, sample.after)}</strong></>}</span></li>)}</ul>
            </>
          ))}
      </section>
    </FormDialog>
  );
}
