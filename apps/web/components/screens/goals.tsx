'use client';

import { useState, type FormEvent } from 'react';
import { AlertDialog, Button, Checkbox, CheckboxGroup, Input, Label, Modal, NumberField, TextField } from '@heroui/react';
import { Plus, Trash2 } from 'lucide-react';
import { addDays, type GoalInput, type GoalMetric } from '@tickwise/core';
import type { GoalWithProgress } from '@/lib/source';
import { useData } from '@/lib/use-data';
import { GoalCard } from '../goal';
import { Choice } from '../forms';
import { useSource } from '../providers';
import { attempt, Empty, Loaded, PageHeader, Panel } from '../ui';

const METRICS: Record<GoalMetric, string> = { human_time: 'Mon temps de code', agent_time: 'Temps des agents', ai_cost: 'Coût des agents' };
const PERIODS: Record<GoalInput['period'], string> = { day: 'Par jour', week: 'Par semaine', month: 'Par mois' };
const DIRECTIONS: Record<GoalInput['direction'], string> = { at_least: 'Au moins', at_most: 'Au plus' };
const EVERYTHING = 'tous';

export function Goals() {
  const { source } = useSource();
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<GoalWithProgress | null>(null);
  const state = useData('goals', (api) => api.goals());
  const remove = async () => {
    if (removing && await attempt(() => source.deleteGoal(removing.id), 'Objectif supprimé')) state.reload();
    setRemoving(null);
  };

  return (
    <>
      <PageHeader title="Objectifs" action={<Button onPress={() => setCreating(true)}><Plus size={18} aria-hidden="true" />Nouvel objectif</Button>}>Un temps à atteindre, ou un coût à ne pas dépasser</PageHeader>
      <Loaded state={state}>
        {(goals) => goals.length ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {goals.map((goal, index) => <Panel key={goal.id} index={index}><GoalCard goal={goal} action={<Button isIconOnly variant="ghost" size="sm" className="-mr-2 -mt-1 text-muted" onPress={() => setRemoving(goal)} aria-label={`Supprimer ${goal.title}`}><Trash2 size={17} aria-hidden="true" /></Button>} /></Panel>)}
            <button type="button" onClick={() => setCreating(true)} className="grid min-h-48 cursor-pointer place-content-center justify-items-center gap-2 rounded-[1.125rem] border-2 border-dashed border-border font-semibold text-muted transition-colors hover:border-human hover:text-foreground focus-visible:outline-2 focus-visible:outline-foreground"><Plus size={22} aria-hidden="true" />Ajouter un objectif</button>
          </div>
        ) : <Panel><Empty title="Aucun objectif." action={<Button onPress={() => setCreating(true)}>Fixer le premier</Button>}>Vise un temps de code, un temps d’agent ou un coût à ne pas dépasser.</Empty></Panel>}
      </Loaded>
      <Modal>
        <Modal.Backdrop isOpen={creating} onOpenChange={setCreating}>
          <Modal.Container size="md"><Modal.Dialog>{creating && <GoalForm close={() => setCreating(false)} onCreated={state.reload} />}</Modal.Dialog></Modal.Container>
        </Modal.Backdrop>
      </Modal>
      <AlertDialog>
        <AlertDialog.Backdrop isOpen={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
          <AlertDialog.Container size="sm">
            <AlertDialog.Dialog>
              <AlertDialog.Header><AlertDialog.Heading className="text-2xl">Supprimer cet objectif ?</AlertDialog.Heading></AlertDialog.Header>
              <AlertDialog.Body className="text-base">« {removing?.title} » disparaît avec sa progression. Ton temps enregistré ne change pas.</AlertDialog.Body>
              <AlertDialog.Footer><Button variant="ghost" onPress={() => setRemoving(null)}>Garder</Button><Button variant="danger" onPress={remove}>Supprimer</Button></AlertDialog.Footer>
            </AlertDialog.Dialog>
          </AlertDialog.Container>
        </AlertDialog.Backdrop>
      </AlertDialog>
    </>
  );
}

function GoalForm({ close, onCreated }: { close: () => void; onCreated: () => void }) {
  const { source } = useSource();
  const projects = useData('goal-projects', (api) => api.projects());
  const [title, setTitle] = useState('');
  const [metric, setMetric] = useState<GoalMetric>('human_time');
  const [direction, setDirection] = useState<GoalInput['direction']>('at_least');
  const [period, setPeriod] = useState<GoalInput['period']>('week');
  const [amount, setAmount] = useState(10);
  const [project, setProject] = useState(EVERYTHING);
  const [languages, setLanguages] = useState<string[]>([]);
  const known = useData('goal-languages', (api) => { const to = api.currentDate(); return api.breakdown({ from: addDays(to, -29), to }, 'language'); });
  const [busy, setBusy] = useState(false);
  const cost = metric === 'ai_cost';
  const names: Record<string, string> = { [EVERYTHING]: 'Tous les projets', ...Object.fromEntries((projects.data ?? []).map((item) => [item.id, item.name])) };
  const suggestion = `${METRICS[metric]} : ${DIRECTIONS[direction].toLowerCase()} ${Number.isFinite(amount) ? amount.toLocaleString('fr-FR') : ''} ${cost ? '$' : 'h'} ${PERIODS[period].toLowerCase()}${metric === 'human_time' && languages.length ? `, en ${languages.join(' et ')}` : ''}`;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !(amount > 0)) return;
    setBusy(true);
    const input: GoalInput = { title: title.trim() || suggestion, metric, direction, period, target: cost ? amount : Math.round(amount * 3600), project_ids: project === EVERYTHING ? [] : [project], languages: metric === 'human_time' ? languages : [] };
    if (await attempt(() => source.createGoal(input), 'Objectif créé')) { onCreated(); close(); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit}>
      <Modal.CloseTrigger aria-label="Fermer" />
      <Modal.Header><Modal.Heading className="text-2xl">Nouvel objectif</Modal.Heading></Modal.Header>
      <Modal.Body className="grid gap-5 py-4 sm:grid-cols-2">
        <Choice label="Ce que je mesure" value={metric} options={METRICS} onChange={(value) => { setMetric(value); setDirection(value === 'human_time' ? 'at_least' : 'at_most'); }} />
        <Choice label="Projet" value={project} options={names} onChange={setProject} />
        <Choice label="Sens" value={direction} options={DIRECTIONS} onChange={setDirection} />
        <NumberField value={amount} onChange={setAmount} minValue={cost ? 1 : 0.5} step={cost ? 1 : 0.5} fullWidth>
          <Label>{cost ? 'Montant en dollars' : 'Durée en heures'}</Label>
          <NumberField.Group><NumberField.DecrementButton /><NumberField.Input /><NumberField.IncrementButton /></NumberField.Group>
        </NumberField>
        <Choice label="Période" value={period} options={PERIODS} onChange={setPeriod} />
        {metric === 'human_time' && (known.data?.items.length ?? 0) > 0 && (
          <CheckboxGroup value={languages} onChange={setLanguages} className="sm:col-span-2">
            <Label className="mb-1">Langages, si tu veux n’en compter que certains</Label>
            <div className="flex flex-wrap gap-x-6">{known.data!.items.slice(0, 8).map((item) => <Checkbox key={item.key} value={item.label} className="m-0 py-2"><Checkbox.Content className="text-base"><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>{item.label}</Checkbox.Content></Checkbox>)}</div>
          </CheckboxGroup>
        )}
        <TextField value={title} onChange={setTitle} fullWidth className="sm:col-span-2"><Label>Nom, si tu veux</Label><Input placeholder={suggestion} /></TextField>
      </Modal.Body>
      <Modal.Footer><Button variant="ghost" onPress={close}>Annuler</Button><Button type="submit" isDisabled={busy || !(amount > 0)}>Créer l’objectif</Button></Modal.Footer>
    </form>
  );
}
