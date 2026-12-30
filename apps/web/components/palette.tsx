'use client';

import { t } from '@tickwise/core';
import { useRouter } from 'next/navigation';
import { ListBox, Modal, SearchField } from '@heroui/react';
import { Autocomplete, useFilter } from 'react-aria-components';
import { useData } from '@/lib/use-data';
import { SETTINGS } from '@/lib/settings-nav';
import { NAV } from './nav';

/** Ctrl+K or Cmd+K: every screen, the settings and the projects. */
export function Palette({ isOpen, onOpenChange }: { isOpen: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Modal>
      <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
        <Modal.Container placement="top" size="lg">
          <Modal.Dialog aria-label={t('Go to a screen or a project')} className="p-0">{isOpen && <Choices close={() => onOpenChange(false)} />}</Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

function Choices({ close }: { close: () => void }) {
  const router = useRouter();
  const { contains } = useFilter({ sensitivity: 'base' });
  const projects = useData('palette', (source) => source.projects());
  const entries = [
    ...NAV.map((item) => ({ id: item.href, label: item.label, kind: t('Screen') })),
    ...SETTINGS.map((item) => ({ id: `/app/reglages/${item.id}`, label: item.label, kind: t('Setting') })),
    { id: '/appareil', label: t('Connect VS Code'), kind: t('Screen') },
    ...(projects.data ?? []).map((project) => ({ id: `/app/projets/${project.id}`, label: project.name, kind: t('Project') })),
  ];
  return (
    <Autocomplete filter={contains}>
      <SearchField autoFocus aria-label={t('Search for a screen or a project')} className="border-b-4 border-human">
        <SearchField.Group className="h-16 border-0 px-3">
          <SearchField.SearchIcon /><SearchField.Input placeholder={t('Screen or project')} className="text-xl sm:text-xl" /><SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>
      <ListBox
        aria-label={t('Results')} className="max-h-[50vh] overflow-y-auto p-2" items={entries}
        renderEmptyState={() => <p className="p-4 text-muted">{t('No screen or project has that name.')}</p>}
        onAction={(key) => { close(); router.push(String(key)); }}
      >
        {(entry) => (
          <ListBox.Item id={entry.id} textValue={entry.label} className="min-h-11">
            <span className="flex w-full items-center justify-between gap-4 text-base"><span className="font-semibold">{entry.label}</span><span className="text-sm text-muted">{entry.kind}</span></span>
          </ListBox.Item>
        )}
      </ListBox>
    </Autocomplete>
  );
}
