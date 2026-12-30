/** Correction rules: the same calculation for the preview and for applying them. */
import { t } from './locale.ts';
import type { Rule, RuleField, RuleInput, RulePreview } from './types.ts';

export type RuleSubject = Partial<Record<RuleField, string | null>>;

/** Explains what keeps a rule from working, or `null` if it is correct. */
export function ruleProblem(rule: RuleInput): string | null {
  if (!rule.value.trim()) return t('Écris la valeur à chercher.');
  if (rule.value.length > 500) return t('La valeur dépasse 500 caractères.');
  if (rule.operator === 'regex') try { new RegExp(rule.value); } catch { return t('Cette expression régulière n’est pas valide.'); }
  if (rule.action === 'set' && !rule.target_field) return t('Choisis ce qu’il faut changer.');
  if (rule.action === 'set' && !rule.target_value?.trim()) return t('Écris la nouvelle valeur.');
  return null;
}

export function matchesRule(rule: RuleInput, subject: RuleSubject): boolean {
  const text = subject[rule.field];
  if (text == null) return false;
  if (rule.operator === 'equals') return text === rule.value;
  if (rule.operator === 'contains') return text.includes(rule.value);
  if (rule.operator === 'starts_with') return text.startsWith(rule.value);
  try { return new RegExp(rule.value).test(text); } catch { return false; }
}

/** Applies the rules in order. `null`: the activity is excluded. */
export function applyRules<T extends RuleSubject>(rules: readonly (RuleInput & { enabled?: boolean })[], subject: T): T | null {
  let result = subject;
  for (const rule of [...rules].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))) {
    if (rule.enabled === false || !matchesRule(rule, result)) continue;
    if (rule.action === 'exclude') return null;
    if (rule.target_field) result = { ...result, [rule.target_field]: rule.target_value ?? null };
  }
  return result;
}

export interface RuleSample extends RuleSubject { entity: string; seconds: number; heartbeats: number }

/** What the rule would change, without changing anything. An activity that already has the right value doesn't count. */
export function previewRule(rule: RuleInput, samples: readonly RuleSample[]): RulePreview {
  const field = rule.action === 'set' ? rule.target_field ?? null : null;
  const touched = samples.filter((sample) => matchesRule(rule, sample) && (!field || (sample[field] ?? null) !== (rule.target_value ?? null)));
  const seen = new Map<string, RulePreview['samples'][number]>();
  for (const sample of touched) if (!seen.has(sample.entity)) seen.set(sample.entity, { entity: sample.entity, before: field ? sample[field] ?? null : sample.project ?? null, after: field ? rule.target_value ?? null : null });
  return {
    matched_heartbeats: touched.reduce((sum, sample) => sum + sample.heartbeats, 0),
    seconds_affected: touched.reduce((sum, sample) => sum + sample.seconds, 0),
    samples: [...seen.values()].slice(0, 5),
  };
}

export const nextPosition = (rules: readonly Rule[]) => rules.reduce((most, rule) => Math.max(most, rule.position), 0) + 1;
