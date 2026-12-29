'use client';

import { t } from '@tickwise/core';
import { useState, type FormEvent, type ReactNode } from 'react';
import { AlertDialog, Button, Form, Input, Label, ListBox, Modal, Select, TextArea, TextField, toast } from '@heroui/react';
import { Check, Copy } from 'lucide-react';
import { attempt } from './ui';

interface FieldProps {
  label: string; value: string; onChange: (value: string) => void; hint?: ReactNode; error?: string; type?: string; placeholder?: string; autoComplete?: string;
  required?: boolean; mono?: boolean; lines?: number; autoFocus?: boolean; name?: string; inputMode?: 'decimal' | 'email' | 'url'; maxLength?: number;
}
/** Un champ avec son nom, son aide et son erreur. */
export function Field({ label, value, onChange, hint, error, placeholder, required, mono, lines, ...props }: FieldProps) {
  const style = mono ? 'mono' : '';
  return (
    <TextField value={value} onChange={onChange} isRequired={required} isInvalid={Boolean(error)} fullWidth {...props}>
      <Label>{label}</Label>
      {lines ? <TextArea rows={lines} placeholder={placeholder} className={`min-h-24 text-base ${style}`} /> : <Input placeholder={placeholder} className={style} />}
      {(error || hint) && <p className={`mt-1.5 text-sm ${error ? 'font-semibold text-danger' : 'text-muted'}`}>{error || hint}</p>}
    </TextField>
  );
}

export function Choice<K extends string>({ label, name, value, options, onChange, className }: { label: string; name?: string; value: K; options: Partial<Record<K, string>>; onChange: (value: K) => void; className?: string }) {
  return (
    <Select placeholder={t('Choisir')} selectedKey={value} onSelectionChange={(key) => key && onChange(key as K)} fullWidth className={className} aria-label={label ? undefined : name}>
      {label && <Label>{label}</Label>}
      <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
      <Select.Popover><ListBox>{(Object.entries(options) as [K, string][]).map(([id, text]) => <ListBox.Item key={id} id={id} textValue={text}>{text}<ListBox.ItemIndicator /></ListBox.Item>)}</ListBox></Select.Popover>
    </Select>
  );
}

interface FormDialogProps {
  open: boolean; onClose: () => void; title: string; submit: string; ready?: boolean; done?: string; children: ReactNode; size?: 'sm' | 'md' | 'lg';
  /** Renvoie `false` pour garder la fenêtre ouverte. */
  onSubmit: () => Promise<unknown>;
}
/** Fenêtre avec un formulaire. Elle se ferme quand l'écriture a réussi. */
export function FormDialog({ open, onClose, title, submit, ready = true, done, children, size = 'md', onSubmit }: FormDialogProps) {
  const [busy, setBusy] = useState(false);
  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !ready) return;
    setBusy(true);
    let keep = false;
    if (await attempt(async () => { keep = (await onSubmit()) === false; }, done) && !keep) onClose();
    setBusy(false);
  };
  return (
    <Modal>
      <Modal.Backdrop isOpen={open} onOpenChange={(value) => !value && onClose()}>
        <Modal.Container size={size}>
          <Modal.Dialog>
            {/* Sans hauteur limitée, le bas d’une longue fenêtre serait hors d’atteinte sur téléphone. */}
            <Form onSubmit={send} className="flex min-h-0 flex-col">
              <Modal.CloseTrigger aria-label={t('Fermer')} />
              <Modal.Header><Modal.Heading className="text-2xl">{title}</Modal.Heading></Modal.Header>
              <Modal.Body className="grid gap-5 py-4">{children}</Modal.Body>
              <Modal.Footer><Button variant="ghost" onPress={onClose}>{t('Annuler')}</Button><Button type="submit" isDisabled={busy || !ready}>{submit}</Button></Modal.Footer>
            </Form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

export interface Question { title: string; text: ReactNode; action: string; done?: string; run: () => Promise<unknown> }
/** Demande une confirmation avant ce qui ne se rattrape pas. */
export function useConfirm() {
  const [question, setQuestion] = useState<Question | null>(null);
  // La dernière question reste affichée pendant que la fenêtre se ferme.
  const [shown, setShown] = useState<Question | null>(null);
  const [busy, setBusy] = useState(false);
  const ask = (next: Question) => { setShown(next); setQuestion(next); };
  const accept = async () => {
    if (!question || busy) return;
    setBusy(true);
    await attempt(question.run, question.done);
    setBusy(false);
    setQuestion(null);
  };
  const dialog = (
    <AlertDialog>
      <AlertDialog.Backdrop isOpen={question !== null} onOpenChange={(open) => !open && setQuestion(null)}>
        <AlertDialog.Container size="sm">
          <AlertDialog.Dialog>
            <AlertDialog.Header><AlertDialog.Heading className="text-2xl">{shown?.title}</AlertDialog.Heading></AlertDialog.Header>
            <AlertDialog.Body className="text-base">{shown?.text}</AlertDialog.Body>
            <AlertDialog.Footer><Button variant="ghost" onPress={() => setQuestion(null)}>{t('Annuler')}</Button><Button variant="danger" isDisabled={busy} onPress={accept}>{shown?.action}</Button></AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </AlertDialog>
  );
  return { ask, dialog };
}

export function CopyButton({ text, label = t('Copier') }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { toast.danger(t('La copie a échoué'), { description: t('Sélectionne le texte et copie-le à la main.') }); }
  };
  return <Button variant="outline" size="sm" onPress={copy} aria-label={copied ? t('Copié') : label} className="shrink-0">{copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}{copied ? t('Copié') : t('Copier')}</Button>;
}

/** Texte à recopier ailleurs. */
export function Snippet({ text, label }: { text: string; label: string }) {
  return <div className="flex items-start gap-3 rounded-xl bg-surface-secondary p-3 pl-4"><code className="mono min-w-0 flex-1 self-center whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{text}</code><CopyButton text={text} label={label} /></div>;
}

/** Un secret montré une seule fois, juste après sa création. */
export function SecretDialog({ secret, title, children, onClose }: { secret: string | null; title: string; children: ReactNode; onClose: () => void }) {
  return (
    <Modal>
      <Modal.Backdrop isOpen={secret !== null} onOpenChange={(open) => !open && onClose()} isDismissable={false}>
        <Modal.Container size="md">
          <Modal.Dialog>
            <Modal.Header><Modal.Heading className="text-2xl">{title}</Modal.Heading></Modal.Header>
            <Modal.Body className="grid gap-4 py-4 text-base">{children}<Snippet text={secret ?? ''} label={t('Copier le secret')} /></Modal.Body>
            <Modal.Footer><Button onPress={onClose}>{t('Je l’ai copié')}</Button></Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

/** Lignes aérées : un titre, un détail, des actions. */
export function Rows({ children }: { children: ReactNode }) { return <ul className="divide-y divide-border">{children}</ul>; }
export function RowItem({ icon, title, detail, children }: { icon?: ReactNode; title: ReactNode; detail?: ReactNode; children?: ReactNode }) {
  return (
    <li className="flex flex-wrap items-start gap-x-4 gap-y-3 py-4 first:pt-0 last:pb-0 sm:items-center">
      {icon && <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-default">{icon}</span>}
      <div className="min-w-0 flex-1 basis-40"><p className="font-semibold [overflow-wrap:anywhere]">{title}</p>{detail && <p className="mt-0.5 text-sm text-muted [overflow-wrap:anywhere]">{detail}</p>}</div>
      {children && <div className={`flex flex-wrap items-center gap-2 ${icon ? 'max-sm:w-full max-sm:pl-14' : 'max-sm:w-full'}`}>{children}</div>}
    </li>
  );
}
export const Tag = ({ children, tone = 'plain' }: { children: ReactNode; tone?: 'plain' | 'agent' | 'good' | 'bad' }) => <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-semibold ${{ plain: 'bg-default', agent: 'bg-glacier', good: 'bg-success/15', bad: 'bg-danger/10 text-danger' }[tone]}`}>{children}</span>;
