'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Button, Input, Label, Modal, TextField } from '@heroui/react';
import { formatDay, formatDuration, formatUsd, type Project } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { useSource } from '../providers';
import { Ribbons } from '../ribbons';
import { attempt, Loaded, Mark } from '../ui';

export function ProjectDetail({ id }: { id: string }) {
  const state = useData(`project-${id}`, (source) => source.project(id));
  return (
    <>
      <p className="page pt-10"><Link href="/app/projets" className="font-semibold underline underline-offset-4">Tous les projets</Link></p>
      <div className={state.data ? '' : 'page'}>
        <Loaded state={state}>
          {({ project, branches, files }) => (
            <>
              <header className="page pb-12 pt-6 lg:pb-16">
                <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
                  <h1 className="max-w-full text-[clamp(2.75rem,9vw,8rem)] tracking-[-0.05em] [overflow-wrap:anywhere]">{project.name}</h1>
                  <Rename project={project} onDone={state.reload} />
                </div>
                <p className="mt-5 text-lg text-muted">
                  Suivi depuis le {formatDay(project.first_seen_at, { day: 'numeric', month: 'long', year: 'numeric' })}.{' '}
                  {project.repository && /^https:\/\//.test(project.repository.url) && <a href={project.repository.url} target="_blank" rel="noreferrer" className="font-semibold text-foreground underline underline-offset-4">{project.repository.full_name}</a>}
                </p>
              </header>
              <dl className="grid sm:grid-cols-2 lg:grid-cols-[2fr_1.4fr_1fr]">
                <Total label={<><Mark who="human" /> Toi</>} value={formatDuration(project.totals.human_seconds)} className="bg-peach" />
                <Total label={<><Mark who="agent" /> Agents</>} value={formatDuration(project.totals.agent_seconds)} className="bg-glacier" />
                <Total label="Coût IA estimé" value={formatUsd(project.totals.ai_cost_usd)} className="bg-white sm:max-lg:col-span-2" />
              </dl>
              <div className="page grid gap-16 py-16 lg:grid-cols-2 lg:gap-20 lg:py-24">
                <section aria-labelledby="branches">
                  <h2 id="branches" className="title mb-8">Branches</h2>
                  {branches.length ? <Ribbons size="small" rows={branches.map((branch) => ({ ...branch, key: branch.name, label: branch.name }))} /> : <p className="text-lg text-muted">Aucune branche connue. Vérifie que leurs noms ne sont pas masqués dans les réglages.</p>}
                </section>
                <section aria-labelledby="fichiers">
                  <h2 id="fichiers" className="title mb-8">Fichiers</h2>
                  {files.length ? <Ribbons size="small" rows={files.map((file) => ({ ...file, key: file.path, label: file.path, note: file.language ?? undefined }))} /> : <p className="text-lg text-muted">Aucun fichier sur les 30 derniers jours.</p>}
                </section>
              </div>
            </>
          )}
        </Loaded>
      </div>
    </>
  );
}

function Total({ label, value, className }: { label: React.ReactNode; value: string; className: string }) {
  return <div className={`px-[clamp(1.25rem,4vw,4rem)] py-10 ${className}`}><dt className="flex items-center gap-2 text-lg">{label}</dt><dd className="figure mt-5 text-[clamp(3rem,6vw,6rem)]">{value}</dd></div>;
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
