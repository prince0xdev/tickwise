import { words } from '@tickwise/core';
import { Bell, Blocks, BrainCircuit, CalendarClock, EyeOff, FileInput, Globe, KeyRound, MonitorSmartphone, UserRound, Webhook, Wand2, type LucideIcon } from 'lucide-react';

export interface SettingsItem { id: string; label: string; hint: string; icon: LucideIcon }
export const SETTINGS_GROUPS: { title: string; items: SettingsItem[] }[] = words([
  { title: 'Tracking', items: [
    { id: 'vie-privee', label: 'Privacy', hint: 'What leaves your computer, and what never does', icon: EyeOff },
    { id: 'temps', label: 'Time', hint: 'Pauses, time zone and start of the week', icon: CalendarClock },
    { id: 'corrections', label: 'Corrections', hint: 'Rules to sort or exclude your activity', icon: Wand2 },
  ] },
  { title: 'Account', items: [
    { id: 'compte', label: 'Account', hint: 'Your name, your address and your session', icon: UserRound },
    { id: 'acces', label: 'Keys and machines', hint: 'Who can send or read your data', icon: KeyRound },
    { id: 'donnees', label: 'Import and export', hint: 'Your data is yours: take it back whenever you want', icon: FileInput },
  ] },
  { title: 'Sharing', items: [
    { id: 'rapports', label: 'Reports', hint: 'A short email, as often as you choose', icon: Bell },
    { id: 'profil', label: 'Profile and badges', hint: 'Everything is private until you turn something on', icon: Globe },
  ] },
  { title: 'Tools', items: [
    { id: 'applications', label: 'Apps', hint: 'Tickwise on your phone, in your editor and your browser', icon: MonitorSmartphone },
    { id: 'integrations', label: 'Integrations', hint: 'GitHub, GitLab, Slack and your calendar', icon: Blocks },
    { id: 'assistant', label: 'Assistant and MCP', hint: 'Your model, your key, and access for your agents', icon: BrainCircuit },
    { id: 'developpeurs', label: 'Developers', hint: 'Signed webhooks and OAuth apps', icon: Webhook },
  ] },
]);
export const SETTINGS: SettingsItem[] = SETTINGS_GROUPS.flatMap((group) => group.items);
