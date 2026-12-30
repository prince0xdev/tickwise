'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import { Button, ComboBox, Form, Input, Label, ListBox, Slider, TextField } from '@heroui/react';
import { computeDurations, formatDuration, formatHour, type Privacy, type Settings, t, totalSeconds } from '@tickwise/core';
import { useData } from '@/lib/use-data';
import { PrivacyPreview } from '../../privacy-preview';
import { useSource } from '../../providers';
import { Choice } from '../../forms';
import { attempt, Loaded, Panel, Toggle } from '../../ui';

export function PrivacySettings() {
  const state = useData('privacy', (source) => source.privacy());
  return <Loaded state={state}>{(privacy) => <PrivacySection initial={privacy} />}</Loaded>;
}
export function TimeSettings() {
  const state = useData('settings', (source) => source.settings());
  return <Loaded state={state}>{(settings) => <div className="grid gap-5"><IdleSection initial={settings} /><Clock settings={settings} /></div>}</Loaded>;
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
    <div className="grid items-start gap-5 xl:grid-cols-[1.2fr_1fr]">
        <Panel title={t('Hide some names')} hint={t('Names are hidden on your computer, before anything is sent. The server never gets the real name.')}>
          <div className="divide-y divide-border border-y border-border">
            <Toggle isSelected={privacy.hide_file_names} onChange={(value) => change({ hide_file_names: value })} hint={t('Only the file extension remains. The folder is removed too.')}>{t('Hide files')}</Toggle>
            <Toggle isSelected={privacy.hide_folder_names} onChange={(value) => change({ hide_folder_names: value })}>{t('Hide folders')}</Toggle>
            <Toggle isSelected={privacy.hide_branch_names} onChange={(value) => change({ hide_branch_names: value })}>{t('Hide branches')}</Toggle>
            <Toggle isSelected={privacy.hide_project_names} onChange={(value) => change({ hide_project_names: value })}>{t('Hide projects')}</Toggle>
          </div>
          <Form className="mt-8" onSubmit={async (event) => { event.preventDefault(); const next = pattern.trim(); if (next && valid(next) && !privacy.exclude.includes(next) && await change({ exclude: [...privacy.exclude, next] })) setPattern(''); }}>
            <TextField value={pattern} onChange={setPattern} isInvalid={wrong} fullWidth>
              <Label>{t('Never track these paths')}</Label>
              <div className="flex gap-3"><Input placeholder="clients/acme" className="mono flex-1" aria-describedby="aide-chemin" /><Button type="submit" variant="outline" isDisabled={!pattern.trim() || wrong}>{t('Add')}</Button></div>
            </TextField>
            <p id="aide-chemin" className="mt-1.5 text-sm">{wrong ? t('This expression isn’t valid. Check the brackets and parentheses.') : t('Part of a path, or a regular expression.')}</p>
          </Form>
          {privacy.exclude.length > 0 && <ul className="mt-4 grid gap-2">{privacy.exclude.map((item) => <li key={item} className="flex items-center justify-between gap-4 rounded-xl bg-surface-secondary pl-4"><code className="mono min-w-0 truncate">{item}</code><Button variant="ghost" aria-label={t('Remove {0}', item)} onPress={() => change({ exclude: privacy.exclude.filter((other) => other !== item) })}>{t('Remove')}</Button></li>)}</ul>}
        </Panel>
        <div className="xl:sticky xl:top-20"><PrivacyPreview privacy={privacy} /></div>
    </div>
  );
}

// Minutes of a sample hour when the editor gave a sign of life.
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
    <Panel title={t('Idle timeout')} hint={t('A pause shorter than this counts as work. A longer pause is taken out.')}>
          <Slider value={minutes} onChange={(value) => setMinutes(value as number)} onChangeEnd={(value) => save(value as number)} minValue={1} maxValue={60} className="max-w-xl">
            <Label className="text-base">{t('Timeout')}</Label><Slider.Output className="text-2xl font-extrabold">{`${minutes} min`}</Slider.Output>
            <Slider.Track className="h-6"><Slider.Fill /><Slider.Thumb /></Slider.Track>
          </Slider>
        <div className="mt-10">
          <p className="mb-5 text-lg" aria-live="polite">{t('In this sample hour, ')}<span className="font-bold">{formatDuration(totalSeconds(durations))}</span>{t(' are counted.')}</p>
          <div aria-hidden="true" className="relative h-24 border-b-4 border-foreground">
            {durations.map((duration) => <span key={duration.start} className="absolute bottom-0 h-14 rounded-t-md bg-human transition-all duration-300" style={{ left: `${duration.start / 36}%`, width: `${duration.seconds / 36}%` } as CSSProperties} />)}
            {EXAMPLE.map((beat) => <span key={beat.time} className="absolute bottom-0 h-20 w-0.5 -translate-x-1/2 bg-foreground" style={{ left: `${beat.time / 36}%` }} />)}
          </div>
          <div aria-hidden="true" className="mt-2 flex justify-between text-sm text-muted"><span>{formatHour(10)}</span><span>{t('10:30')}</span><span>{formatHour(11)}</span></div>
          <p className="mt-4 text-muted">{t('Each line is an activity signal. Orange is the time counted.')}</p>
        </div>
    </Panel>
  );
}

function Clock({ settings }: { settings: Settings }) {
  const { source } = useSource();
  const [zone, setZone] = useState(settings.timezone);
  const [saved, setSaved] = useState(settings.timezone);
  const [start, setStart] = useState(settings.week_start);
  // The saved time zone stays available, even if this browser doesn't list it.
  const zones = useMemo(() => [...new Set([settings.timezone, ...Intl.supportedValuesOf('timeZone')])].map((id) => ({ id })), [settings.timezone]);
  const save = async () => { if (await attempt(() => source.updateSettings({ timezone: zone }), t('Time zone saved. Times will be right the next time the page loads.'))) setSaved(zone); };
  const change = async (next: Settings['week_start']) => { const before = start; setStart(next); if (!await attempt(() => source.updateSettings({ week_start: next }))) setStart(before); };
  return (
    <Panel index={1} title={t('Days and weeks')}>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Form className="min-w-0" onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <div className="flex flex-wrap items-end gap-3">
            <ComboBox selectedKey={zone} onSelectionChange={(key) => key && setZone(String(key))} fullWidth className="min-w-0 flex-1 basis-48">
              <Label>{t('Time zone')}</Label>
              <ComboBox.InputGroup><Input placeholder={t('Search for a city')} /><ComboBox.Trigger /></ComboBox.InputGroup>
              <ComboBox.Popover><ListBox items={zones}>{(item: { id: string }) => <ListBox.Item id={item.id} textValue={item.id}>{item.id}<ListBox.ItemIndicator /></ListBox.Item>}</ListBox></ComboBox.Popover>
            </ComboBox>
            <Button type="submit" variant="outline" isDisabled={zone === saved}>{t('Save')}</Button>
          </div>
          <p className="mt-1.5 text-sm text-muted">{t('Your days are cut at midnight in this time zone.')}</p>
        </Form>
        <Choice label={t('The week starts on')} value={start} options={{ monday: t('Monday'), sunday: t('Sunday') }} onChange={change} />
      </div>
    </Panel>
  );
}
