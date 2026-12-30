'use client';

import { useState } from 'react';
import { Accordion, SearchField } from '@heroui/react';
import { t } from '@tickwise/core';
import type { ApiField, ApiGroup, ApiRoute } from '@/lib/docs-nav';

const access = (route: ApiRoute) => {
  if (route.access === 'public') return t('No key needed');
  if (route.access === 'session') return t('Only from the website, signed in');
  return route.access === 'key' ? t('Any key') : route.access;
};

function Fields({ title, fields }: { title: string; fields: ApiField[] }) {
  if (!fields.length) return null;
  return (
    <div>
      <h3 className="text-base">{title}</h3>
      <ul className="mt-2 divide-y divide-border">
        {fields.map((field) => (
          <li key={field.name} className="grid gap-x-6 gap-y-1 py-2.5 sm:grid-cols-[14rem_minmax(0,1fr)]">
            <span><code className="font-mono text-[0.9375rem] font-bold [overflow-wrap:anywhere]">{field.name}</code>{field.required && <span className="ml-2 text-sm text-muted">{t('required')}</span>}</span>
            <span className="min-w-0 [overflow-wrap:anywhere]"><span className="text-muted">{field.type}</span>{field.about && <span className="block">{field.about}</span>}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The contract's routes, sorted by theme. The search looks at the address, the description and the permission. */
export function ApiRoutes({ groups }: { groups: ApiGroup[] }) {
  const [search, setSearch] = useState('');
  const wanted = search.toLowerCase().split(/\s+/).filter(Boolean);
  const found = groups.map((group) => ({ ...group, routes: group.routes.filter((route) => { const text = `${group.name} ${route.method} ${route.path} ${route.about} ${route.access}`.toLowerCase(); return wanted.every((word) => text.includes(word)); }) })).filter((group) => group.routes.length);
  const count = found.reduce((sum, group) => sum + group.routes.length, 0);
  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <SearchField value={search} onChange={setSearch} aria-label={t('Filter the routes')} className="w-full sm:w-96"><SearchField.Group><SearchField.SearchIcon /><SearchField.Input placeholder={t('An address, a word, a permission')} /><SearchField.ClearButton /></SearchField.Group></SearchField>
        <p aria-live="polite" className="text-base text-muted">{t('{0} route{1}', count, count > 1 ? 's' : '')}</p>
      </div>
      {found.map((group) => (
        <section key={group.name} className="mt-12">
          <h2 lang="en" className="text-[1.625rem]">{group.name}</h2>
          <Accordion variant="default" allowsMultipleExpanded className="mt-3 px-0">
            {group.routes.map((route) => (
              <Accordion.Item key={`${route.method} ${route.path}`} id={`${route.method} ${route.path}`}>
                <Accordion.Heading><Accordion.Trigger className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-0 py-3.5 text-left">
                  <span className="grid min-w-0 gap-x-5 gap-y-1 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]"><span className="flex min-w-0 gap-3 font-mono text-[0.9375rem]"><span className="w-15 shrink-0 font-bold">{route.method}</span><span className="min-w-0 [overflow-wrap:anywhere]">{route.path}</span></span><span lang="en" className="text-base font-normal text-foreground/75">{route.about}</span></span>
                  <Accordion.Indicator className="size-5 text-foreground" />
                </Accordion.Trigger></Accordion.Heading>
                <Accordion.Panel><Accordion.Body className="grid gap-6 px-0 pb-7">
                  <p className="flex flex-wrap gap-x-8 gap-y-1"><span><span className="text-muted">{t('Permission')}</span> <strong>{access(route)}</strong></span><span><span className="text-muted">{t('Planned for')}</span> <strong>{route.version}</strong></span></p>
                  <Fields title={t('In the address')} fields={route.params} />
                  <Fields title={t('In the body')} fields={route.body} />
                </Accordion.Body></Accordion.Panel>
              </Accordion.Item>
            ))}
          </Accordion>
        </section>
      ))}
      {!found.length && <p className="mt-12 text-muted">{t('No route matches. Try a shorter word.')}</p>}
    </div>
  );
}
