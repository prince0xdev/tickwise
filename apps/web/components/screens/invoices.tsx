'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, Checkbox, CheckboxGroup, Input, Label, TextField } from '@heroui/react';
import { ArrowLeft, FileDown, Plus, Trash2 } from 'lucide-react';
import { addDays, formatDay, formatMoney, invoiceLine, invoiceTotals, isAmount, type Invoice, type InvoiceLine } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { DateInput } from '../dates';
import { Choice, Field, FormDialog, Tag, useConfirm } from '../forms';
import { useSource } from '../providers';
import { attempt, Empty, Loaded, PageHeader, Panel } from '../ui';

const STATUS: Record<Invoice['status'], { label: string; tone: 'plain' | 'good' | 'bad' | 'agent' }> = { draft: { label: 'Brouillon', tone: 'plain' }, issued: { label: 'À payer', tone: 'agent' }, paid: { label: 'Payée', tone: 'good' }, void: { label: 'Annulée', tone: 'bad' } };
const CURRENCIES = { EUR: 'Euro', USD: 'Dollar américain', XOF: 'Franc CFA, BCEAO', XAF: 'Franc CFA, BEAC', CAD: 'Dollar canadien', CHF: 'Franc suisse', GBP: 'Livre sterling' } as const;
const amount = (value: string) => value.trim().replace(',', '.');
const long = (date: string) => formatDay(date, { day: 'numeric', month: 'long', year: 'numeric' });

export function Invoices() {
  const state = useData('invoices', (source) => source.list<Invoice>('/invoices'));
  const [creating, setCreating] = useState(false);
  return (
    <>
      <PageHeader title="Factures" action={<Button onPress={() => setCreating(true)}><Plus size={17} aria-hidden="true" />Nouvelle facture</Button>}>Ton temps mesuré, prêt à envoyer. Le temps de tes agents n’est jamais facturé.</PageHeader>
      <Loaded state={state}>
        {(list) => (
          <Panel>
            {list.length ? (
              <ul className="divide-y divide-border">
                {list.map((invoice) => (
                  <li key={invoice.id} className="group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-1 py-4 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_7rem_9rem]">
                    <div><Link href={`/app/factures/${invoice.id}`} className="text-lg font-bold underline-offset-4 after:absolute after:inset-0 group-hover:underline">{invoice.client_name}</Link><p className="text-sm text-muted">{invoice.number ? `N° ${invoice.number}` : 'Sans numéro'}, du {formatDay(invoice.from, { day: 'numeric', month: 'short' })} au {formatDay(invoice.to, { day: 'numeric', month: 'short', year: 'numeric' })}</p></div>
                    <span className="max-sm:order-last"><Tag tone={STATUS[invoice.status].tone}>{STATUS[invoice.status].label}</Tag></span>
                    <strong className="text-right text-lg">{formatMoney(invoice.total, invoice.currency)}</strong>
                  </li>
                ))}
              </ul>
            ) : <Empty title="Aucune facture." action={<Button onPress={() => setCreating(true)}>Préparer la première</Button>}>Choisis un client, des projets et des dates. Les heures se remplissent toutes seules.</Empty>}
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
  const today = source.currentDate();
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
    <FormDialog open onClose={onClose} title="Nouvelle facture" submit="Préparer le brouillon" size="lg" ready={ready} onSubmit={create}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Client" value={client} onChange={setClient} required autoFocus />
        <Field label="Adresse, si tu veux" value={address} onChange={setAddress} />
        <DateInput label="Du" value={from} max={to} onChange={setFrom} /><DateInput label="Au" value={to} min={from} max={today} onChange={setTo} />
        <div className="sm:col-span-2"><Loaded state={projects}>{(list) => <CheckboxGroup value={chosen} onChange={pick} isRequired><Label className="mb-1">Projets</Label><div className="flex flex-wrap gap-x-6">{list.map((project) => <Checkbox key={project.id} value={project.id} className="m-0 py-2"><Checkbox.Content className="text-base"><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>{project.name}</Checkbox.Content></Checkbox>)}</div></CheckboxGroup>}</Loaded></div>
        <Field label="Taux horaire" value={rate} onChange={setRate} required inputMode="decimal" error={rate && !isAmount(amount(rate)) ? 'Écris un montant, comme 45 ou 45,50.' : undefined} />
        <Choice label="Devise" value={currency} options={CURRENCIES} onChange={setCurrency} />
        <Field label="Taxe, en %" value={tax} onChange={setTax} inputMode="decimal" error={taxRate >= 0 && taxRate <= 100 ? undefined : 'La taxe va de 0 à 100 %.'} />
        <DateInput label="À payer avant le" value={due} onChange={setDue} />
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
  const good = (row: (typeof rows)[number]) => row.description.trim() !== '' && row.hours.trim() !== '' && Number(amount(row.hours)) >= 0 && isAmount(amount(row.rate));
  const valid = rows.length > 0 && rows.every(good);
  const lines: InvoiceLine[] = draft && valid ? rows.map((row) => invoiceLine(row.description.trim(), Number(amount(row.hours)) * 3600, amount(row.rate), row.project_id)) : invoice.lines;
  const totals = draft && valid ? invoiceTotals(lines, invoice.tax_rate) : invoice;
  const changed = draft && valid && JSON.stringify(lines) !== JSON.stringify(invoice.lines);
  const edit = (key: number, patch: Partial<(typeof rows)[number]>) => setRows((list) => list.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const save = () => source.request('PATCH', `/invoices/${invoice.id}`, { body: { lines } });
  const move = (status: 'paid' | 'void') => source.request('PATCH', `/invoices/${invoice.id}`, { body: { status } });
  const download = () => attempt(async () => {
    const url = source.fileUrl(`/invoices/${invoice.id}/pdf`);
    if (!url) throw new Error('Le PDF n’est pas prêt.');
    const link = Object.assign(document.createElement('a'), { href: url, download: `facture-${invoice.number ?? 'brouillon'}.pdf` });
    link.click();
    if (url.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(url), 10_000);
  });
  return (
    <>
      <PageHeader back={<p className="mb-3"><Link href="/app/factures" className="inline-flex items-center gap-1.5 text-[0.9375rem] font-semibold text-muted hover:text-foreground"><ArrowLeft size={16} aria-hidden="true" />Factures</Link></p>} title={invoice.number ? `Facture ${invoice.number}` : 'Brouillon'} action={
        <div className="flex flex-wrap gap-3">
          {changed ? <Button onPress={async () => { if (await attempt(save, 'Brouillon enregistré')) reload(); }}>Enregistrer</Button> : <Button variant="outline" onPress={download}><FileDown size={17} aria-hidden="true" />Télécharger le PDF</Button>}
          {draft && <Button isDisabled={!valid || changed} onPress={() => ask({ title: 'Émettre cette facture ?', text: 'Elle reçoit son numéro et ne se modifie plus. Tu pourras seulement la marquer payée ou l’annuler.', action: 'Émettre', done: 'Facture émise', run: async () => { await source.request('POST', `/invoices/${invoice.id}/issue`); reload(); } })}>Émettre</Button>}
          {invoice.status === 'issued' && <Button onPress={async () => { if (await attempt(() => move('paid'), 'Facture payée')) reload(); }}>Marquer comme payée</Button>}
        </div>}>{draft ? 'Rien n’est figé tant que tu ne l’émets pas.' : <Tag tone={STATUS[invoice.status].tone}>{STATUS[invoice.status].label}</Tag>}</PageHeader>
      <article className="panel arrive mx-auto max-w-4xl !p-0">
        <span aria-hidden="true" className="ruler-marks block h-4 rounded-t-[inherit] bg-human" />
        <div className="p-6 sm:p-10">
          <div className="flex flex-wrap justify-between gap-x-10 gap-y-6">
            <div><p className="text-sm text-muted">Pour</p><p className="text-xl font-bold">{invoice.client_name}</p>{invoice.client_address && <p className="whitespace-pre-line text-muted">{invoice.client_address}</p>}</div>
            <dl className="grid grid-cols-[auto_auto] content-start gap-x-6 gap-y-1 text-[0.9375rem]"><dt className="text-muted">Période</dt><dd>{formatDay(invoice.from, { day: 'numeric', month: 'short' })} au {formatDay(invoice.to, { day: 'numeric', month: 'short', year: 'numeric' })}</dd>{invoice.issued_at && <><dt className="text-muted">Émise le</dt><dd>{long(invoice.issued_at)}</dd></>}{invoice.due_at && <><dt className="text-muted">À payer avant le</dt><dd>{long(invoice.due_at)}</dd></>}</dl>
          </div>
          <div className="mt-10 grid gap-3">
            <div aria-hidden="true" className="grid grid-cols-[minmax(0,1fr)_5.5rem_6.5rem_8rem_2.5rem] gap-3 border-b border-border pb-2 text-sm text-muted max-md:hidden"><span>Travail</span><span className="text-right">Heures</span><span className="text-right">Taux</span><span className="text-right">Montant</span></div>
            {draft ? rows.map((row, index) => (
              <div key={row.key} role="group" aria-label={`Ligne ${index + 1}`} className="grid grid-cols-2 items-center gap-3 border-b border-border pb-4 md:grid-cols-[minmax(0,1fr)_5.5rem_6.5rem_8rem_2.5rem] md:border-0 md:pb-0">
                <TextField aria-label="Travail" value={row.description} onChange={(description) => edit(row.key, { description })} fullWidth className="max-md:col-span-2"><Input /></TextField>
                <TextField aria-label="Heures" value={row.hours} onChange={(hours) => edit(row.key, { hours })} inputMode="decimal" fullWidth><Input className="text-right" /></TextField>
                <TextField aria-label="Taux" value={row.rate} onChange={(rate) => edit(row.key, { rate })} inputMode="decimal" fullWidth><Input className="text-right" /></TextField>
                <strong className="md:text-right">{good(row) ? formatMoney(invoiceLine(row.description, Number(amount(row.hours)) * 3600, amount(row.rate), null).amount, invoice.currency) : <span className="text-danger">à corriger</span>}</strong>
                <Button isIconOnly variant="ghost" size="sm" className="justify-self-end" isDisabled={rows.length === 1} aria-label={`Retirer la ligne ${index + 1}`} onPress={() => setRows((list) => list.filter((item) => item.key !== row.key))}><Trash2 size={17} aria-hidden="true" /></Button>
              </div>
            )) : invoice.lines.map((line, index) => (
              <div key={index} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 border-b border-border pb-3 md:grid-cols-[minmax(0,1fr)_5.5rem_6.5rem_8rem_2.5rem]"><span className="font-semibold">{line.description}</span><span className="text-right max-md:hidden">{line.hours.toLocaleString('fr-FR')}</span><span className="text-right max-md:hidden">{formatMoney(line.rate, invoice.currency)}</span><strong className="text-right">{formatMoney(line.amount, invoice.currency)}</strong><span className="text-sm text-muted md:hidden">{line.hours.toLocaleString('fr-FR')} h à {formatMoney(line.rate, invoice.currency)}</span></div>
            ))}
            {draft && <Button variant="ghost" size="sm" className="justify-self-start" onPress={() => setRows((list) => [...list, { key: Math.max(0, ...list.map((row) => row.key)) + 1, description: '', project_id: null, hours: '1', rate: list.at(-1)?.rate ?? '0' }])}><Plus size={16} aria-hidden="true" />Ajouter une ligne</Button>}
          </div>
          <dl className="ml-auto mt-8 grid max-w-xs grid-cols-[1fr_auto] gap-x-6 gap-y-2">
            <dt className="text-muted">Sous-total</dt><dd className="text-right">{formatMoney(totals.subtotal, invoice.currency)}</dd>
            <dt className="text-muted">Taxe, {invoice.tax_rate.toLocaleString('fr-FR')} %</dt><dd className="text-right">{formatMoney(totals.tax, invoice.currency)}</dd>
            <dt className="self-end border-t border-border pt-3 font-bold">Total</dt><dd className="border-t border-border pt-3 text-right text-[1.75rem] font-extrabold leading-tight tracking-[-0.03em]">{formatMoney(totals.total, invoice.currency)}</dd>
          </dl>
        </div>
      </article>
      <div className="mx-auto mt-6 flex max-w-4xl flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted">{draft ? 'Relis les heures avant d’émettre.' : 'Une facture émise ne se modifie plus.'}{demo && ' Exemple : ce document n’a aucune valeur.'} Vérifie les mentions demandées dans ton pays.</p>
        {draft && <Button variant="danger-soft" size="sm" onPress={() => ask({ title: 'Supprimer ce brouillon ?', text: 'Ton temps mesuré ne change pas.', action: 'Supprimer', done: 'Brouillon supprimé', run: async () => { await source.request('DELETE', `/invoices/${invoice.id}`); router.push('/app/factures'); } })}>Supprimer le brouillon</Button>}
        {invoice.status === 'issued' && <Button variant="danger-soft" size="sm" onPress={() => ask({ title: 'Annuler cette facture ?', text: 'Son numéro reste utilisé, et elle ne pourra plus être payée.', action: 'Annuler la facture', done: 'Facture annulée', run: async () => { await move('void'); reload(); } })}>Annuler la facture</Button>}
      </div>
      {dialog}
    </>
  );
}
