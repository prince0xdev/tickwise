'use client';

import { useRouter } from 'next/navigation';
import { useState, type CSSProperties } from 'react';
import { Button, Input, Label, Slider, TextField } from '@heroui/react';
import { computeDurations, formatDuration, totalSeconds, type Privacy, type Settings } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { PrivacyPreview } from '../privacy-preview';
import { useSource } from '../providers';
import { attempt, LinkButton, Loaded, Toggle } from '../ui';

export function SettingsScreen() {
  const state = useData('settings', async (source) => ({ settings: await source.settings(), privacy: await source.privacy() }));
  return (
    <>
      <div className="page pb-12 pt-12 lg:pt-16"><h1 className="text-[clamp(3.25rem,10vw,8rem)] tracking-[-0.05em]">Réglages</h1></div>
      <div className={state.data ? '' : 'page'}><Loaded state={state}>{({ settings, privacy }) => <><PrivacySection initial={privacy} /><IdleSection initial={settings} /><Account settings={settings} /></>}</Loaded></div>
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
    <section aria-labelledby="masquage" className="bg-peach">
      <div className="page grid gap-12 py-14 lg:grid-cols-2 lg:gap-20 lg:py-20">
        <div>
          <h2 id="masquage" className="title">Masquage</h2>
          <p className="mt-4 max-w-[48ch] text-lg">Le masquage se fait sur ton poste, avant l’envoi. Le serveur ne reçoit jamais le vrai nom.</p>
          <div className="mt-8 divide-y divide-foreground/15 border-y border-foreground/15">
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
          {privacy.exclude.length > 0 && <ul className="mt-4 grid gap-2">{privacy.exclude.map((item) => <li key={item} className="flex items-center justify-between gap-4 bg-white/60 pl-4"><code className="mono min-w-0 truncate">{item}</code><Button variant="ghost" aria-label={`Retirer ${item}`} onPress={() => change({ exclude: privacy.exclude.filter((other) => other !== item) })}>Retirer</Button></li>)}</ul>}
        </div>
        <div className="lg:sticky lg:top-8 lg:self-start"><PrivacyPreview privacy={privacy} /></div>
      </div>
    </section>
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
    <section aria-labelledby="inactivite" className="bg-white">
      <div className="page py-14 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-20">
          <div>
            <h2 id="inactivite" className="title">Délai d’inactivité</h2>
            <p className="mt-4 max-w-[48ch] text-lg text-muted">Une pause plus courte que ce délai compte comme du travail. Une pause plus longue est retirée.</p>
          </div>
          <Slider value={minutes} onChange={(value) => setMinutes(value as number)} onChangeEnd={(value) => save(value as number)} minValue={1} maxValue={60} className="self-end">
            <Label className="text-base">Délai</Label><Slider.Output className="text-3xl font-extrabold">{`${minutes} min`}</Slider.Output>
            <Slider.Track className="h-6"><Slider.Fill /><Slider.Thumb /></Slider.Track>
          </Slider>
        </div>
        <div className="mt-14">
          <p className="mb-5 text-xl" aria-live="polite">Sur cette heure d’exemple, <span className="mono font-bold">{formatDuration(totalSeconds(durations))}</span> sont comptées.</p>
          <div aria-hidden="true" className="relative h-24 border-b-4 border-foreground">
            {durations.map((duration) => <span key={duration.start} className="absolute bottom-0 h-14 bg-human transition-all duration-300" style={{ left: `${duration.start / 36}%`, width: `${duration.seconds / 36}%` } as CSSProperties} />)}
            {EXAMPLE.map((beat) => <span key={beat.time} className="absolute bottom-0 h-20 w-0.5 -translate-x-1/2 bg-foreground" style={{ left: `${beat.time / 36}%` }} />)}
          </div>
          <div aria-hidden="true" className="mono mt-2 flex justify-between text-sm"><span>10 h</span><span>10 h 30</span><span>11 h</span></div>
          <p className="mt-4 text-muted">Chaque trait est un signe d’activité. L’orange est le temps compté.</p>
        </div>
      </div>
    </section>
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
    <section aria-labelledby="compte" className="page grid gap-10 py-14 lg:grid-cols-2 lg:gap-20 lg:py-20">
      <div>
        <h2 id="compte" className="title mb-8">Fuseau horaire</h2>
        <form onSubmit={(event) => { event.preventDefault(); if (known) void attempt(() => source.updateSettings({ timezone: zone }), 'Fuseau enregistré. Les heures seront à jour au prochain chargement.'); }}>
          <TextField value={zone} onChange={setZone} isInvalid={!known} fullWidth>
            <Label>Les journées sont coupées à minuit, ici</Label>
            <div className="flex gap-3"><Input list="fuseaux" className="flex-1" /><Button type="submit" variant="outline" isDisabled={!known || zone === settings.timezone}>Enregistrer</Button></div>
          </TextField>
          <datalist id="fuseaux">{Intl.supportedValuesOf('timeZone').map((name) => <option key={name} value={name} />)}</datalist>
          {!known && <p className="mt-1.5 text-sm">Fuseau inconnu. Exemple : Africa/Porto-Novo.</p>}
        </form>
      </div>
      <div>
        <h2 className="title mb-8">Accès</h2>
        <div className="flex flex-wrap gap-3"><LinkButton href="/appareil" variant="outline">Connecter VS Code</LinkButton>{demo ? <LinkButton href="/" variant="ghost">Quitter la démonstration</LinkButton> : <Button variant="ghost" onPress={leave}>Se déconnecter</Button>}</div>
      </div>
    </section>
  );
}
