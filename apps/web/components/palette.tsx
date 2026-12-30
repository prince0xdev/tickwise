'use client';

import { t } from '@tickwise/core';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { ListBox, Modal, SearchField } from '@heroui/react';
import { Autocomplete, useFilter } from 'react-aria-components';
import { useData } from '@/lib/use-data';
import { SETTINGS } from '@/lib/settings-nav';
import { NAV } from './nav';

interface Entry { id: string; label: string; kind: string; text?: string }
/** A search window: the results follow the letters, and the arrows choose. */
export function SearchModal({ isOpen, onOpenChange, title, children }: { isOpen: boolean; onOpenChange: (open: boolean) => void; title: string; children: ReactNode }) {
  return (
    <Modal>
      <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
        <Modal.Container placement="top" size="lg">
          <Modal.Dialog aria-label={title} className="p-0">{isOpen && children}</Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

export function SearchList({ entries, label, placeholder, empty, close }: { entries: Entry[]; label: string; placeholder: string; empty: string; close: () => void }) {
  const router = useRouter();
  const { contains } = useFilter({ sensitivity: 'base' });
  return (
    <Autocomplete filter={(text, wanted) => wanted.trim().split(/\s+/).every((word) => contains(text, word))}>
      <SearchField autoFocus aria-label={label} className="border-b-4 border-human">
        <SearchField.Group className="h-16 border-0 px-3">
          <SearchField.SearchIcon /><SearchField.Input placeholder={placeholder} className="text-xl sm:text-xl" /><SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>
      <ListBox
        aria-label={t('Results')} className="max-h-[50vh] overflow-y-auto p-2" items={entries}
        renderEmptyState={() => <p className="p-4 text-muted">{empty}</p>}
        onAction={(key) => { close(); router.push(String(key)); }}
      >
        {(entry) => (
          <ListBox.Item id={entry.id} aria-label={`${entry.label}, ${entry.kind}`} textValue={`${entry.label} ${entry.kind} ${entry.text ?? ''}`} className="min-h-11">
            <span className="flex w-full items-center justify-between gap-4 text-base"><span className="font-semibold">{entry.label}</span><span className="shrink-0 text-sm text-muted">{entry.kind}</span></span>
          </ListBox.Item>
        )}
      </ListBox>
    </Autocomplete>
  );
}

/** Ctrl+K or Cmd+K: every screen, the settings and the projects. */
export function Palette({ isOpen, onOpenChange }: { isOpen: boolean; onOpenChange: (open: boolean) => void }) {
  return <SearchModal isOpen={isOpen} onOpenChange={onOpenChange} title={t('Go to a screen or a project')}><Choices close={() => onOpenChange(false)} /></SearchModal>;
}

/** Opens and closes a search with Ctrl+K or Cmd+K. */
export function useSearchKey(toggle: () => void) {
  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        toggle();
      }
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, [toggle]);
}

function Choices({ close }: { close: () => void }) {
  const projects = useData('palette', (source) => source.projects());
  const entries = [
    ...NAV.map((item) => ({ id: item.href, label: item.label, kind: t('Screen') })),
    ...SETTINGS.map((item) => ({ id: `/app/settings/${item.id}`, label: item.label, kind: t('Setting') })),
    { id: '/docs', label: t('Documentation'), kind: t('Screen') },
    { id: '/device', label: t('Connect VS Code'), kind: t('Screen') },
    ...(projects.data ?? []).map((project) => ({ id: `/app/projects/${project.id}`, label: project.name, kind: t('Project') })),
  ];
  return <SearchList entries={entries} label={t('Search for a screen or a project')} placeholder={t('Screen or project')} empty={t('No screen or project has that name.')} close={close} />;
}
