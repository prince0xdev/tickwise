'use client';

import { useMemo, useState } from 'react';
import { Label, ListBox, SearchField, Select } from '@heroui/react';
import { formatDay } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { Ribbons } from '../ribbons';
import { Empty, LinkButton, Loaded } from '../ui';

const SORTS = { temps: 'Mon temps', agents: 'Temps des agents', recent: 'Dernière activité', nom: 'Nom' } as const;
type Sort = keyof typeof SORTS;

export function Projects() {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<Sort>('temps');
  const state = useData('projects', (source) => source.projects());
  const rows = useMemo(() => {
    const plain = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const order = {
      temps: (project: Item) => -project.totals.human_seconds, agents: (project: Item) => -project.totals.agent_seconds, recent: (project: Item) => -Date.parse(project.last_seen_at), nom: () => 0,
    }[sort];
    return (state.data ?? []).filter((project) => plain(project.name).includes(plain(search.trim())))
      .sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name, 'fr'))
      .map((project) => ({
        key: project.id, label: project.name, human_seconds: project.totals.human_seconds, agent_seconds: project.totals.agent_seconds,
        note: `Vu le ${formatDay(project.last_seen_at, { day: 'numeric', month: 'long' })}`,
      }));
  }, [state.data, search, sort]);

  return (
    <>
      <div className="page pb-12 pt-12 lg:pt-16">
        <h1 className="text-[clamp(3.25rem,10vw,8rem)] tracking-[-0.05em]">Projets</h1>
        <div className="mt-8 flex flex-wrap items-end gap-4">
          <SearchField value={search} onChange={setSearch} className="w-full sm:w-80">
            <Label>Chercher un projet</Label>
            <SearchField.Group className="min-h-11"><SearchField.SearchIcon /><SearchField.Input placeholder="Nom du projet" className="text-base" /><SearchField.ClearButton /></SearchField.Group>
          </SearchField>
          <Select selectedKey={sort} onSelectionChange={(key) => key && setSort(key as Sort)} className="w-full sm:w-60">
            <Label>Trier par</Label>
            <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
            <Select.Popover><ListBox>{Object.entries(SORTS).map(([id, label]) => <ListBox.Item key={id} id={id} textValue={label}>{label}<ListBox.ItemIndicator /></ListBox.Item>)}</ListBox></Select.Popover>
          </Select>
        </div>
      </div>
      <section aria-label="Liste des projets" className="min-h-[50vh] bg-white">
        <div className="page py-12 lg:py-16">
          <Loaded state={state}>
            {(projects) => projects.length === 0
              ? <Empty title="Aucun projet pour l’instant." action={<LinkButton href="/appareil">Connecter VS Code</LinkButton>}>Un projet est créé tout seul quand tu ouvres un dossier dans VS Code.</Empty>
              : rows.length === 0 ? <p role="status" className="text-lg">Aucun projet ne contient « {search} ».</p>
              : <Ribbons rows={rows} href={(id) => `/app/projets/${id}`} />}
          </Loaded>
        </div>
      </section>
    </>
  );
}
type Item = { name: string; last_seen_at: string; totals: { human_seconds: number; agent_seconds: number } };
