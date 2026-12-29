'use client';

import { useState, type FormEvent } from 'react';
import { AlertDialog, Button, Input, Label, ListBox, Modal, NumberField, Select, TextField } from '@heroui/react';
import type { GoalInput, GoalMetric } from '@tickwise/core';
import type { GoalWithProgress } from '@/lib/source';
import { useData } from '@/lib/use-data';
import { GoalRow } from '../goal';
import { useSource } from '../providers';
import { attempt, Empty, Loaded } from '../ui';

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
    <div className="min-h-screen bg-peach">
      <div className="page py-12 lg:py-16">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-6 lg:mb-16">
          <h1 className="text-[clamp(3.25rem,10vw,8rem)] tracking-[-0.05em]">Objectifs</h1>
          <Button size="lg" className="bg-foreground text-background" onPress={() => setCreating(true)}>Nouvel objectif</Button>
        </div>
        <Loaded state={state}>
          {(goals) => goals.length ? (
            <div className="grid gap-16">
              {goals.map((goal) => <GoalRow key={goal.id} goal={goal} large action={<Button variant="ghost" onPress={() => setRemoving(goal)} aria-label={`Supprimer ${goal.title}`}>Supprimer</Button>} />)}
            </div>
          ) : <Empty title="Aucun objectif." action={<Button className="bg-foreground text-background" onPress={() => setCreating(true)}>Fixer le premier</Button>}>Vise un temps de code, un temps d’agent ou un coût à ne pas dépasser.</Empty>}
        </Loaded>
      </div>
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
    </div>
  );
}

function Choice<K extends string>({ label, value, options, onChange }: { label: string; value: K; options: Record<K, string>; onChange: (value: K) => void }) {
  return (
    <Select selectedKey={value} onSelectionChange={(key) => key && onChange(key as K)} fullWidth>
      <Label>{label}</Label>
      <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
      <Select.Popover><ListBox>{(Object.entries(options) as [K, string][]).map(([id, text]) => <ListBox.Item key={id} id={id} textValue={text}>{text}<ListBox.ItemIndicator /></ListBox.Item>)}</ListBox></Select.Popover>
    </Select>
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
  const [busy, setBusy] = useState(false);
  const cost = metric === 'ai_cost';
  const names: Record<string, string> = { [EVERYTHING]: 'Tous les projets', ...Object.fromEntries((projects.data ?? []).map((item) => [item.id, item.name])) };
  const suggestion = `${METRICS[metric]} : ${DIRECTIONS[direction].toLowerCase()} ${Number.isFinite(amount) ? amount.toLocaleString('fr-FR') : ''} ${cost ? '$' : 'h'} ${PERIODS[period].toLowerCase()}`;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !(amount > 0)) return;
    setBusy(true);
    const input: GoalInput = { title: title.trim() || suggestion, metric, direction, period, target: cost ? amount : Math.round(amount * 3600), project_ids: project === EVERYTHING ? [] : [project] };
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
        <TextField value={title} onChange={setTitle} fullWidth><Label>Nom, si tu veux</Label><Input placeholder={suggestion} /></TextField>
      </Modal.Body>
      <Modal.Footer><Button variant="ghost" onPress={close}>Annuler</Button><Button type="submit" isDisabled={busy || !(amount > 0)}>Créer l’objectif</Button></Modal.Footer>
    </form>
  );
}
