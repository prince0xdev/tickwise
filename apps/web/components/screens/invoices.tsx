'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, Checkbox, CheckboxGroup, Input, Label, TextField } from '@heroui/react';
import { ArrowLeft, FileDown, Plus, Trash2 } from 'lucide-react';
import { localeTag, addDays, formatDay, formatMoney, type Invoice, invoiceLine, type InvoiceLine, invoiceTotals, isAmount, t, unprintable, unprintableIn, type User, words } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { DateInput } from '../dates';
import { Choice, Field, FormDialog, Tag, useConfirm } from '../forms';
import { useSource, useToday } from '../providers';
import { attempt, Empty, Loaded, PageHeader, Panel } from '../ui';

const STATUS: Record<Invoice['status'], { label: string; tone: 'plain' | 'good' | 'bad' | 'agent' }> = words({ draft: { label: 'Brouillon', tone: 'plain' }, issued: { label: 'À payer', tone: 'agent' }, paid: { label: 'Payée', tone: 'good' }, void: { label: 'Annulée', tone: 'bad' } });
const CURRENCIES = words({ EUR: 'Euro', USD: 'Dollar américain', XOF: 'Franc CFA, BCEAO', XAF: 'Franc CFA, BEAC', CAD: 'Dollar canadien', CHF: 'Franc suisse', GBP: 'Livre sterling' } as const);
const amount = (value: string) => value.trim().replace(',', '.');
const long = (date: string) => formatDay(date, { day: 'numeric', month: 'long', year: 'numeric' });

/** Un nom que le PDF ne sait pas écrire s'annonce avant l'envoi, jamais après. */
function Unprintable({ chars }: { chars: string[] }) {
  return chars.length > 0 && <p role="status" className="rounded-xl border border-border bg-surface-secondary px-4 py-3 text-[0.9375rem]">{t('Le PDF ne sait pas écrire {0}. Il mettra « ? » à la place : écris ces noms en lettres latines, grecques ou cyrilliques.', chars.slice(0, 12).join(' '))}</p>;
}

export function Invoices() {
  const state = useData('invoices', (source) => source.list<Invoice>('/invoices'));
  const [creating, setCreating] = useState(false);
  return (
    <>
      <PageHeader title={t('Factures')} action={<Button onPress={() => setCreating(true)}><Plus size={17} aria-hidden="true" />{t('Nouvelle facture')}</Button>}>{t('Ton temps mesuré, prêt à envoyer. Le temps de tes agents n’est jamais facturé.')}</PageHeader>
      <Loaded state={state}>
        {(list) => (
          <Panel>
            {list.length ? (
              <ul className="divide-y divide-border">
                {list.map((invoice) => (
                  <li key={invoice.id} className="group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-1 py-4 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_7rem_9rem]">
                    <div><Link href={`/app/factures/${invoice.id}`} className="text-lg font-bold underline-offset-4 after:absolute after:inset-0 group-hover:underline">{invoice.client_name}</Link><p className="text-sm text-muted">{t('{0}, du {1} au {2}', invoice.number ? t('N° {0}', invoice.number) : t('Sans numéro'), formatDay(invoice.from, { day: 'numeric', month: 'short' }), formatDay(invoice.to, { day: 'numeric', month: 'short', year: 'numeric' }))}</p></div>
                    <span className="max-sm:order-last"><Tag tone={STATUS[invoice.status].tone}>{STATUS[invoice.status].label}</Tag></span>
                    <strong className="text-right text-lg">{formatMoney(invoice.total, invoice.currency)}</strong>
                  </li>
                ))}
              </ul>
            ) : <Empty title={t('Aucune facture.')} action={<Button onPress={() => setCreating(true)}>{t('Préparer la première')}</Button>}>{t('Choisis un client, des projets et des dates. Les heures se remplissent toutes seules.')}</Empty>}
          </Panel>
        )}
      </Loaded>
      {creating && <NewInvoice onClose={() => setCreating(false)} />}
    </>
  );
}

function NewInvoice({ onClose }: { onClose: () => void }) {
  const { source } = useSource();
  const router = useRouter();
  const today = useToday();
  const projects = useData('invoice-projects', (api) => api.projects());
  const [client, setClient] = useState('');
  const [address, setAddress] = useState('');
  const [from, setFrom] = useState(`${today.slice(0, 8)}01`);
  const [to, setTo] = useState(today);
  const [chosen, setChosen] = useState<string[]>([]);
  const [rate, setRate] = useState('');
  const [currency, setCurrency] = useState<keyof typeof CURRENCIES>('EUR');
  const [tax, setTax] = useState('0');
  const [due, setDue] = useState(addDays(today, 30));
  const taxRate = Number(amount(tax));
  const ready = client.trim() !== '' && chosen.length > 0 && isAmount(amount(rate)) && Number(amount(rate)) > 0 && taxRate >= 0 && taxRate <= 100 && from !== '' && from <= to;
  const pick = (ids: string[]) => {
    setChosen(ids);
    const known = projects.data?.find((project) => ids.includes(project.id) && project.hourly_rate)?.hourly_rate;
    if (!rate && known) setRate(String(known));
  };
  const create = async () => {
    const invoice = await source.request<Invoice>('POST', '/invoices', { body: { client_name: client.trim(), client_address: address.trim() || null, currency, from, to, project_ids: chosen, hourly_rate: amount(rate), tax_rate: taxRate, due_at: due || null } });
    router.push(`/app/factures/${invoice.id}`);
  };
  return (
    <FormDialog open onClose={onClose} title={t('Nouvelle facture')} submit={t('Préparer le brouillon')} size="lg" ready={ready} onSubmit={create}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t('Client')} value={client} onChange={setClient} required autoFocus />
        <Field label={t('Adresse, si tu veux')} value={address} onChange={setAddress} />
        <DateInput label={t('Du')} value={from} max={to} onChange={setFrom} /><DateInput label={t('Au')} value={to} min={from} max={today} onChange={setTo} />
        <div className="sm:col-span-2"><Loaded state={projects}>{(list) => <CheckboxGroup value={chosen} onChange={pick} isRequired><Label className="mb-1">{t('Projets')}</Label><div className="flex flex-wrap gap-x-6">{list.map((project) => <Checkbox key={project.id} value={project.id} className="m-0 py-2"><Checkbox.Content className="text-base"><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>{project.name}</Checkbox.Content></Checkbox>)}</div></CheckboxGroup>}</Loaded></div>
        <Field label={t('Taux horaire')} value={rate} onChange={setRate} required inputMode="decimal" error={rate && !isAmount(amount(rate)) ? t('Écris un montant, comme 45 ou 45,50.') : undefined} />
        <Choice label={t('Devise')} value={currency} options={CURRENCIES} onChange={setCurrency} />
        <Field label={t('Taxe, en %')} value={tax} onChange={setTax} inputMode="decimal" error={taxRate >= 0 && taxRate <= 100 ? undefined : t('La taxe va de 0 à 100 %.')} />
        <DateInput label={t('À payer avant le')} value={due} onChange={setDue} />
        <div className="empty:hidden sm:col-span-2"><Unprintable chars={unprintable([client, address, ...(projects.data ?? []).filter((project) => chosen.includes(project.id)).map((project) => project.name)].join(' '))} /></div>
      </div>
    </FormDialog>
  );
}

export function InvoiceDetail({ id }: { id: string }) {
  const state = useData(`invoice-${id}`, (source) => source.request<Invoice>('GET', `/invoices/${id}`));
  return <Loaded state={state}>{(invoice) => <Paper key={JSON.stringify(invoice)} invoice={invoice} reload={state.reload} />}</Loaded>;
}

function Paper({ invoice, reload }: { invoice: Invoice; reload: () => void }) {
  const { source, demo } = useSource();
  const router = useRouter();
  const draft = invoice.status === 'draft';
  // Les heures et les taux restent du texte pendant la saisie : une virgule ne doit pas effacer la suite.
  const [rows, setRows] = useState(() => invoice.lines.map((line, index) => ({ key: index, description: line.description, project_id: line.project_id, hours: String(line.hours).replace('.', ','), rate: line.rate.replace('.', ',') })));
  const { ask, dialog } = useConfirm();
  const me = useData('invoice-issuer', (api) => api.request<User>('GET', '/me'));
  const good = (row: (typeof rows)[number]) => row.description.trim() !== '' && row.hours.trim() !== '' && Number(amount(row.hours)) >= 0 && isAmount(amount(row.rate));
  const valid = rows.length > 0 && rows.every(good);
  const lines: InvoiceLine[] = draft && valid ? rows.map((row) => invoiceLine(row.description.trim(), Number(amount(row.hours)) * 3600, amount(row.rate), row.project_id)) : invoice.lines;
  const totals = draft && valid ? invoiceTotals(lines, invoice.tax_rate) : invoice;
  const changed = draft && valid && JSON.stringify(lines) !== JSON.stringify(invoice.lines);
  const edit = (key: number, patch: Partial<(typeof rows)[number]>) => setRows((list) => list.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const save = () => source.request('PATCH', `/invoices/${invoice.id}`, { body: { lines } });
  const move = (status: 'paid' | 'void') => source.request('PATCH', `/invoices/${invoice.id}`, { body: { status } });
  const download = () => attempt(async () => {
    const url = await source.fileUrl(`/invoices/${invoice.id}/pdf`);
    if (!url) throw new Error(t('Le PDF n’est pas prêt.'));
    const link = Object.assign(document.createElement('a'), { href: url, download: `facture-${invoice.number ?? 'brouillon'}.pdf` });
    link.click();
    if (url.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(url), 10_000);
  });
  return (
    <>
      <PageHeader back={<p className="mb-3"><Link href="/app/factures" className="inline-flex items-center gap-1.5 text-[0.9375rem] font-semibold text-muted hover:text-foreground"><ArrowLeft size={16} aria-hidden="true" />{t('Factures')}</Link></p>} title={invoice.number ? t('Facture {0}', invoice.number) : t('Brouillon')} action={
        <div className="flex flex-wrap gap-3">
          {changed ? <Button onPress={async () => { if (await attempt(save, t('Brouillon enregistré'))) reload(); }}>{t('Enregistrer')}</Button> : <Button variant="outline" onPress={download}><FileDown size={17} aria-hidden="true" />{t('Télécharger le PDF')}</Button>}
          {draft && <Button isDisabled={!valid || changed} onPress={() => ask({ title: t('Émettre cette facture ?'), text: t('Elle reçoit son numéro et ne se modifie plus. Tu pourras seulement la marquer payée ou l’annuler.'), action: t('Émettre'), done: t('Facture émise'), run: async () => { await source.request('POST', `/invoices/${invoice.id}/issue`); reload(); } })}>{t('Émettre')}</Button>}
          {invoice.status === 'issued' && <Button onPress={async () => { if (await attempt(() => move('paid'), t('Facture payée'))) reload(); }}>{t('Marquer comme payée')}</Button>}
        </div>}>{draft ? t('Rien n’est figé tant que tu ne l’émets pas.') : <Tag tone={STATUS[invoice.status].tone}>{STATUS[invoice.status].label}</Tag>}</PageHeader>
      <div className="mx-auto mb-5 max-w-4xl empty:hidden"><Unprintable chars={unprintableIn({ ...invoice, lines }, { name: me.data?.name ?? me.data?.username ?? '', email: me.data?.email ?? '' })} /></div>
      <article className="panel arrive mx-auto max-w-4xl !p-0">
        <span aria-hidden="true" className="ruler-marks block h-4 rounded-t-[inherit] bg-human" />
        <div className="p-6 sm:p-10">
          <div className="flex flex-wrap justify-between gap-x-10 gap-y-6">
            <div><p className="text-sm text-muted">{t('Pour')}</p><p className="text-xl font-bold">{invoice.client_name}</p>{invoice.client_address && <p className="whitespace-pre-line text-muted">{invoice.client_address}</p>}</div>
            <dl className="grid grid-cols-[auto_auto] content-start gap-x-6 gap-y-1 text-[0.9375rem]"><dt className="text-muted">{t('Période')}</dt><dd>{t('{0} au {1}', formatDay(invoice.from, { day: 'numeric', month: 'short' }), formatDay(invoice.to, { day: 'numeric', month: 'short', year: 'numeric' }))}</dd>{invoice.issued_at && <><dt className="text-muted">{t('Émise le')}</dt><dd>{long(invoice.issued_at)}</dd></>}{invoice.due_at && <><dt className="text-muted">{t('À payer avant le')}</dt><dd>{long(invoice.due_at)}</dd></>}</dl>
          </div>
          <div className="mt-10 grid gap-3">
            <div aria-hidden="true" className="grid grid-cols-[minmax(0,1fr)_5.5rem_6.5rem_8rem_2.5rem] gap-3 border-b border-border pb-2 text-sm text-muted max-md:hidden"><span>{t('Travail')}</span><span className="text-right">{t('Heures')}</span><span className="text-right">{t('Taux')}</span><span className="text-right">{t('Montant')}</span></div>
            {draft ? rows.map((row, index) => (
              <div key={row.key} role="group" aria-label={t('Ligne {0}', index + 1)} className="grid grid-cols-2 items-center gap-3 border-b border-border pb-4 md:grid-cols-[minmax(0,1fr)_5.5rem_6.5rem_8rem_2.5rem] md:border-0 md:pb-0">
                <TextField aria-label={t('Travail')} value={row.description} onChange={(description) => edit(row.key, { description })} fullWidth className="max-md:col-span-2"><Input /></TextField>
                <TextField aria-label={t('Heures')} value={row.hours} onChange={(hours) => edit(row.key, { hours })} inputMode="decimal" fullWidth><Input className="text-right" /></TextField>
                <TextField aria-label={t('Taux')} value={row.rate} onChange={(rate) => edit(row.key, { rate })} inputMode="decimal" fullWidth><Input className="text-right" /></TextField>
                <strong className="md:text-right">{good(row) ? formatMoney(invoiceLine(row.description, Number(amount(row.hours)) * 3600, amount(row.rate), null).amount, invoice.currency) : <span className="text-danger">{t('à corriger')}</span>}</strong>
                <Button isIconOnly variant="ghost" size="sm" className="justify-self-end" isDisabled={rows.length === 1} aria-label={t('Retirer la ligne {0}', index + 1)} onPress={() => setRows((list) => list.filter((item) => item.key !== row.key))}><Trash2 size={17} aria-hidden="true" /></Button>
              </div>
            )) : invoice.lines.map((line, index) => (
              <div key={index} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 border-b border-border pb-3 md:grid-cols-[minmax(0,1fr)_5.5rem_6.5rem_8rem_2.5rem]"><span className="font-semibold">{line.description}</span><span className="text-right max-md:hidden">{line.hours.toLocaleString(localeTag())}</span><span className="text-right max-md:hidden">{formatMoney(line.rate, invoice.currency)}</span><strong className="text-right">{formatMoney(line.amount, invoice.currency)}</strong><span className="text-sm text-muted md:hidden">{t('{0} h à {1}', line.hours.toLocaleString(localeTag()), formatMoney(line.rate, invoice.currency))}</span></div>
            ))}
            {draft && <Button variant="ghost" size="sm" className="justify-self-start" onPress={() => setRows((list) => [...list, { key: Math.max(0, ...list.map((row) => row.key)) + 1, description: '', project_id: null, hours: '1', rate: list.at(-1)?.rate ?? '0' }])}><Plus size={16} aria-hidden="true" />{t('Ajouter une ligne')}</Button>}
          </div>
          <dl className="ml-auto mt-8 grid max-w-xs grid-cols-[1fr_auto] gap-x-6 gap-y-2">
            <dt className="text-muted">{t('Sous-total')}</dt><dd className="text-right">{formatMoney(totals.subtotal, invoice.currency)}</dd>
            <dt className="text-muted">{t('Taxe, {0} %', invoice.tax_rate.toLocaleString(localeTag()))}</dt><dd className="text-right">{formatMoney(totals.tax, invoice.currency)}</dd>
            <dt className="self-end border-t border-border pt-3 font-bold">{t('Total')}</dt><dd className="border-t border-border pt-3 text-right text-[1.75rem] font-extrabold leading-tight tracking-[-0.03em]">{formatMoney(totals.total, invoice.currency)}</dd>
          </dl>
        </div>
      </article>
      <div className="mx-auto mt-6 flex max-w-4xl flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted">{t('{0}{1} Vérifie les mentions demandées dans ton pays.', draft ? t('Relis les heures avant d’émettre.') : t('Une facture émise ne se modifie plus.'), demo && t(' Exemple : ce document n’a aucune valeur.'))}</p>
        {draft && <Button variant="danger-soft" size="sm" onPress={() => ask({ title: t('Supprimer ce brouillon ?'), text: t('Ton temps mesuré ne change pas.'), action: t('Supprimer'), done: t('Brouillon supprimé'), run: async () => { await source.request('DELETE', `/invoices/${invoice.id}`); router.push('/app/factures'); } })}>{t('Supprimer le brouillon')}</Button>}
        {invoice.status === 'issued' && <Button variant="danger-soft" size="sm" onPress={() => ask({ title: t('Annuler cette facture ?'), text: t('Son numéro reste utilisé, et elle ne pourra plus être payée.'), action: t('Annuler la facture'), done: t('Facture annulée'), run: async () => { await move('void'); reload(); } })}>{t('Annuler la facture')}</Button>}
      </div>
      {dialog}
    </>
  );
}
