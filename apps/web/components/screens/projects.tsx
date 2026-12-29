'use client';

import { useMemo, useState } from 'react';
import { ListBox, SearchField, Select, ToggleButton, ToggleButtonGroup } from '@heroui/react';
import { formatDay } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { TimeTable } from '../charts';
import { Empty, LinkButton, Loaded, PageHeader, Panel } from '../ui';

const SORTS = { temps: 'Mon temps', agents: 'Temps des agents', recent: 'Dernière activité', nom: 'Nom' } as const;
type Sort = keyof typeof SORTS;

export function Projects() {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<Sort>('temps');
  const [archived, setArchived] = useState(false);
  const state = useData(`projects-${archived}`, (source) => source.projects(archived));
  const rows = useMemo(() => {
    const plain = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const order = {
      temps: (project: Item) => -project.totals.human_seconds, agents: (project: Item) => -project.totals.agent_seconds, recent: (project: Item) => -Date.parse(project.last_seen_at), nom: () => 0,
    }[sort];
    return (state.data ?? []).filter((project) => plain(project.name).includes(plain(search.trim())))
      .sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name, 'fr'))
      .map((project) => ({
        key: project.id, label: project.name, human_seconds: project.totals.human_seconds, agent_seconds: project.totals.agent_seconds, color: project.color,
        note: formatDay(project.last_seen_at, { day: 'numeric', month: 'long' }),
      }));
  }, [state.data, search, sort]);

  return (
    <>
      <PageHeader title="Projets" action={
        <div className="flex w-full flex-wrap gap-3 sm:w-auto">
          <SearchField aria-label="Chercher un projet" value={search} onChange={setSearch} className="flex-1 sm:w-64 sm:flex-none">
            <SearchField.Group className="min-h-11"><SearchField.SearchIcon /><SearchField.Input placeholder="Chercher un projet" className="text-base" /><SearchField.ClearButton /></SearchField.Group>
          </SearchField>
          <Select aria-label="Trier par" selectedKey={sort} onSelectionChange={(key) => key && setSort(key as Sort)} className="w-full sm:w-52">
            <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
            <Select.Popover><ListBox>{Object.entries(SORTS).map(([id, label]) => <ListBox.Item key={id} id={id} textValue={label}>{label}<ListBox.ItemIndicator /></ListBox.Item>)}</ListBox></Select.Popover>
          </Select>
        </div>}>Temps des 30 derniers jours</PageHeader>
      <Loaded state={state}>
        {(projects) => (
          <Panel title={archived ? 'Projets archivés' : 'Projets en cours'} action={<ToggleButtonGroup aria-label="Projets à montrer" size="sm" selectionMode="single" disallowEmptySelection selectedKeys={[archived ? 'archives' : 'cours']} onSelectionChange={(keys) => setArchived([...keys][0] === 'archives')}><ToggleButton id="cours">En cours</ToggleButton><ToggleButton id="archives">Archivés</ToggleButton></ToggleButtonGroup>}>
            {projects.length === 0
              ? archived ? <p className="py-6 text-center text-muted">Aucun projet archivé. Tu peux en ranger un depuis sa page.</p> : <Empty title="Aucun projet pour l’instant." action={<LinkButton href="/appareil">Connecter VS Code</LinkButton>}>Un projet est créé tout seul quand tu ouvres un dossier dans VS Code.</Empty>
              : rows.length === 0 ? <p role="status" className="py-6 text-center">Aucun projet ne contient « {search} ».</p>
              : <TimeTable first="Projet" note="Dernière activité" rows={rows} href={(id) => `/app/projets/${id}`} />}
          </Panel>
        )}
      </Loaded>
    </>
  );
}
type Item = { name: string; last_seen_at: string; totals: { human_seconds: number; agent_seconds: number } };
