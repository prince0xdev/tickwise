'use client';

import { useRouter } from 'next/navigation';
import { useState, type CSSProperties } from 'react';
import { Button, Input, Label, Slider, Tabs, TextField } from '@heroui/react';
import { computeDurations, formatDuration, totalSeconds, type Privacy, type Settings } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { PrivacyPreview } from '../privacy-preview';
import { useSource } from '../providers';
import { attempt, LinkButton, Loaded, PageHeader, Panel, Toggle } from '../ui';

export function SettingsScreen() {
  const state = useData('settings', async (source) => ({ settings: await source.settings(), privacy: await source.privacy() }));
  return (
    <>
      <PageHeader title="Réglages" />
      <Loaded state={state}>{({ settings, privacy }) => (
        <Tabs defaultSelectedKey="masquage" className="w-full">
          <Tabs.ListContainer className="mb-5 w-full sm:w-fit"><Tabs.List aria-label="Rubriques">{[['masquage', 'Masquage'], ['temps', 'Temps'], ['compte', 'Compte']].map(([id, label]) => <Tabs.Tab key={id} id={id}>{label}<Tabs.Indicator /></Tabs.Tab>)}</Tabs.List></Tabs.ListContainer>
          <Tabs.Panel id="masquage" className="p-0"><PrivacySection initial={privacy} /></Tabs.Panel>
          <Tabs.Panel id="temps" className="p-0"><IdleSection initial={settings} /></Tabs.Panel>
          <Tabs.Panel id="compte" className="p-0"><Account settings={settings} /></Tabs.Panel>
        </Tabs>
      )}</Loaded>
    </>
  );
}

const valid = (pattern: string) => { try { new RegExp(pattern); return true; } catch { return false; } };

function PrivacySection({ initial }: { initial: Privacy }) {
  const { source } = useSource();
  const [privacy, setPrivacy] = useState(initial);
  const [pattern, setPattern] = useState('');
  const change = async (patch: Partial<Privacy>) => {
    const before = privacy;
    setPrivacy({ ...privacy, ...patch });
    const saved = await attempt(() => source.updatePrivacy(patch));
    if (!saved) setPrivacy(before);
    return saved;
  };
  const wrong = pattern !== '' && !valid(pattern);
  return (
    <div className="grid items-start gap-4 lg:gap-5 xl:grid-cols-[1.2fr_1fr]">
        <Panel title="Masquer des noms" hint="Le masquage se fait sur ton poste, avant l’envoi. Le serveur ne reçoit jamais le vrai nom.">
          <div className="divide-y divide-border border-y border-border">
            <Toggle isSelected={privacy.hide_file_names} onChange={(value) => change({ hide_file_names: value })} hint="Seule l’extension du fichier reste. Le dossier part aussi.">Masquer les fichiers</Toggle>
            <Toggle isSelected={privacy.hide_folder_names} onChange={(value) => change({ hide_folder_names: value })}>Masquer les dossiers</Toggle>
            <Toggle isSelected={privacy.hide_branch_names} onChange={(value) => change({ hide_branch_names: value })}>Masquer les branches</Toggle>
            <Toggle isSelected={privacy.hide_project_names} onChange={(value) => change({ hide_project_names: value })}>Masquer les projets</Toggle>
          </div>
          <form className="mt-8" onSubmit={async (event) => { event.preventDefault(); const next = pattern.trim(); if (next && valid(next) && !privacy.exclude.includes(next) && await change({ exclude: [...privacy.exclude, next] })) setPattern(''); }}>
            <TextField value={pattern} onChange={setPattern} isInvalid={wrong} fullWidth>
              <Label>Ne jamais suivre ces chemins</Label>
              <div className="flex gap-3"><Input placeholder="clients/acme" className="mono flex-1" aria-describedby="aide-chemin" /><Button type="submit" variant="outline" isDisabled={!pattern.trim() || wrong}>Ajouter</Button></div>
            </TextField>
            <p id="aide-chemin" className="mt-1.5 text-sm">{wrong ? 'Cette expression n’est pas valide. Vérifie les parenthèses et les crochets.' : 'Un morceau de chemin, ou une expression régulière.'}</p>
          </form>
          {privacy.exclude.length > 0 && <ul className="mt-4 grid gap-2">{privacy.exclude.map((item) => <li key={item} className="flex items-center justify-between gap-4 rounded-xl bg-surface-secondary pl-4"><code className="mono min-w-0 truncate">{item}</code><Button variant="ghost" aria-label={`Retirer ${item}`} onPress={() => change({ exclude: privacy.exclude.filter((other) => other !== item) })}>Retirer</Button></li>)}</ul>}
        </Panel>
        <div className="xl:sticky xl:top-20"><PrivacyPreview privacy={privacy} /></div>
    </div>
  );
}

// Minutes d'une heure d'exemple où l'éditeur a donné signe de vie.
const EXAMPLE = [0, 2, 4, 6, 13, 15, 17, 30, 32, 34, 36, 55, 57, 60].map((minute) => ({ time: minute * 60, project: 'exemple' }));

function IdleSection({ initial }: { initial: Settings }) {
  const { source } = useSource();
  const [minutes, setMinutes] = useState(initial.idle_timeout_minutes);
  const [saved, setSaved] = useState(initial.idle_timeout_minutes);
  const durations = computeDurations(EXAMPLE, minutes);
  const save = async (value: number) => {
    if (await attempt(() => source.updateSettings({ idle_timeout_minutes: value }))) setSaved(value);
    else setMinutes(saved);
  };
  return (
    <Panel title="Délai d’inactivité" hint="Une pause plus courte que ce délai compte comme du travail. Une pause plus longue est retirée.">
          <Slider value={minutes} onChange={(value) => setMinutes(value as number)} onChangeEnd={(value) => save(value as number)} minValue={1} maxValue={60} className="max-w-xl">
            <Label className="text-base">Délai</Label><Slider.Output className="text-2xl font-extrabold">{`${minutes} min`}</Slider.Output>
            <Slider.Track className="h-6"><Slider.Fill /><Slider.Thumb /></Slider.Track>
          </Slider>
        <div className="mt-10">
          <p className="mb-5 text-lg" aria-live="polite">Sur cette heure d’exemple, <span className="font-bold">{formatDuration(totalSeconds(durations))}</span> sont comptées.</p>
          <div aria-hidden="true" className="relative h-24 border-b-4 border-foreground">
            {durations.map((duration) => <span key={duration.start} className="absolute bottom-0 h-14 rounded-t-md bg-human transition-all duration-300" style={{ left: `${duration.start / 36}%`, width: `${duration.seconds / 36}%` } as CSSProperties} />)}
            {EXAMPLE.map((beat) => <span key={beat.time} className="absolute bottom-0 h-20 w-0.5 -translate-x-1/2 bg-foreground" style={{ left: `${beat.time / 36}%` }} />)}
          </div>
          <div aria-hidden="true" className="mt-2 flex justify-between text-sm text-muted"><span>10 h</span><span>10 h 30</span><span>11 h</span></div>
          <p className="mt-4 text-muted">Chaque trait est un signe d’activité. L’orange est le temps compté.</p>
        </div>
    </Panel>
  );
}

function Account({ settings }: { settings: Settings }) {
  const { source, demo } = useSource();
  const router = useRouter();
  const [zone, setZone] = useState(settings.timezone);
  const known = (() => { try { new Intl.DateTimeFormat('fr', { timeZone: zone }); return zone !== ''; } catch { return false; } })();
  const leave = async () => {
    if (await attempt(async () => { const response = await fetch('/api/session', { method: 'DELETE' }); if (!response.ok) throw new Error('La déconnexion a échoué.'); })) router.push('/');
  };
  return (
    <div className="grid items-start gap-4 lg:gap-5 xl:grid-cols-2">
      <Panel title="Fuseau horaire">
        <form onSubmit={(event) => { event.preventDefault(); if (known) void attempt(() => source.updateSettings({ timezone: zone }), 'Fuseau enregistré. Les heures seront à jour au prochain chargement.'); }}>
          <TextField value={zone} onChange={setZone} isInvalid={!known} fullWidth>
            <Label>Les journées sont coupées à minuit, ici</Label>
            <div className="flex gap-3"><Input list="fuseaux" className="flex-1" /><Button type="submit" variant="outline" isDisabled={!known || zone === settings.timezone}>Enregistrer</Button></div>
          </TextField>
          <datalist id="fuseaux">{Intl.supportedValuesOf('timeZone').map((name) => <option key={name} value={name} />)}</datalist>
          {!known && <p className="mt-1.5 text-sm">Fuseau inconnu. Exemple : Africa/Porto-Novo.</p>}
        </form>
      </Panel>
      <Panel index={1} title="Accès" hint="Relie un éditeur, ou ferme ta session sur cet appareil.">
        <div className="flex flex-wrap gap-3"><LinkButton href="/appareil" variant="outline">Connecter VS Code</LinkButton>{demo ? <LinkButton href="/" variant="ghost">Quitter la démonstration</LinkButton> : <Button variant="ghost" onPress={leave}>Se déconnecter</Button>}</div>
      </Panel>
    </div>
  );
}
