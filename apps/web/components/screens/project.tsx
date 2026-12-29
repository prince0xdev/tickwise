'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Button, Input, Label, Modal, TextField } from '@heroui/react';
import { ArrowLeft } from 'lucide-react';
import { formatDay, formatDuration, formatUsd, type Project } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { useSource } from '../providers';
import { TimeTable } from '../charts';
import { attempt, KeyFigures, Loaded, Mark, PageHeader, Panel } from '../ui';

export function ProjectDetail({ id }: { id: string }) {
  const state = useData(`project-${id}`, (source) => source.project(id));
  return (
    <>
      <Loaded state={state}>
        {({ project, branches, files }) => {
          const { totals } = project;
          return (
            <>
              <PageHeader back={<p className="mb-3"><Link href="/app/projets" className="inline-flex items-center gap-1.5 text-[0.9375rem] font-semibold text-muted hover:text-foreground"><ArrowLeft size={16} aria-hidden="true" />Projets</Link></p>} title={project.name} action={<Rename project={project} onDone={state.reload} />}>
                Suivi depuis le {formatDay(project.first_seen_at, { day: 'numeric', month: 'long', year: 'numeric' })}{project.repository && /^https:\/\//.test(project.repository.url) && <>, dépôt <a href={project.repository.url} target="_blank" rel="noreferrer" className="font-semibold text-foreground underline underline-offset-4">{project.repository.full_name}</a></>}
              </PageHeader>
              <div className="grid gap-5">
                <div className="grid gap-5 sm:grid-cols-3">
                  <KeyFigures hero="human" items={[
                    { label: 'Toi', icon: <Mark who="human" />, value: formatDuration(totals.human_seconds), note: 'sur 30 jours' },
                    { label: 'Agents', icon: <Mark who="agent" />, value: formatDuration(totals.agent_seconds), note: `${formatDuration(totals.agent_wall_seconds)} au calendrier` },
                    { label: 'Coût IA estimé', value: formatUsd(totals.ai_cost_usd), note: 'calculé avec les tokens' },
                  ]} />
                </div>
                <div className="grid items-start gap-5 xl:grid-cols-2">
                  <Panel index={3} title="Branches">{branches.length ? <TimeTable first="Branche" rows={branches.map((branch) => ({ ...branch, key: branch.name, label: branch.name }))} /> : <p className="text-muted">Aucune branche connue. Vérifie que leurs noms ne sont pas masqués dans les réglages.</p>}</Panel>
                  <Panel index={4} title="Fichiers">{files.length ? <TimeTable first="Fichier" rows={files.map((file) => ({ ...file, key: file.path, label: file.path }))} /> : <p className="text-muted">Aucun fichier sur les 30 derniers jours.</p>}</Panel>
                </div>
              </div>
            </>
          );
        }}
      </Loaded>
    </>
  );
}

function Rename({ project, onDone }: { project: Project; onDone: () => void }) {
  const { source } = useSource();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(project.name);
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    if (await attempt(() => source.renameProject(project.id, name.trim()), 'Projet renommé')) { setOpen(false); onDone(); }
    setBusy(false);
  };
  return (
    <>
      <Button variant="outline" onPress={() => { setName(project.name); setOpen(true); }}>Renommer</Button>
      <Modal>
        <Modal.Backdrop isOpen={open} onOpenChange={setOpen}>
          <Modal.Container size="sm">
            <Modal.Dialog>
              <Modal.CloseTrigger aria-label="Fermer" />
              <Modal.Header><Modal.Heading className="text-2xl">Renommer le projet</Modal.Heading></Modal.Header>
              <form onSubmit={submit}>
                <Modal.Body><TextField value={name} onChange={setName} isRequired autoFocus fullWidth><Label>Nom</Label><Input /></TextField></Modal.Body>
                <Modal.Footer><Button variant="ghost" onPress={() => setOpen(false)}>Annuler</Button><Button type="submit" isDisabled={!name.trim() || busy}>Renommer</Button></Modal.Footer>
              </form>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
    </>
  );
}
