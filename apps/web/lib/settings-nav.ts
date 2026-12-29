import { words } from '@tickwise/core';
import { Bell, Blocks, BrainCircuit, CalendarClock, EyeOff, FileInput, Globe, KeyRound, MonitorSmartphone, UserRound, Webhook, Wand2, type LucideIcon } from 'lucide-react';

export interface SettingsItem { id: string; label: string; hint: string; icon: LucideIcon }
export const SETTINGS_GROUPS: { title: string; items: SettingsItem[] }[] = words([
  { title: 'Suivi', items: [
    { id: 'vie-privee', label: 'Vie privée', hint: 'Ce qui part de ta machine, et ce qui n’en part jamais', icon: EyeOff },
    { id: 'temps', label: 'Temps', hint: 'Pauses, fuseau horaire et début de semaine', icon: CalendarClock },
    { id: 'corrections', label: 'Corrections', hint: 'Des règles pour ranger ou exclure ton activité', icon: Wand2 },
  ] },
  { title: 'Compte', items: [
    { id: 'compte', label: 'Compte', hint: 'Ton nom, ton adresse et ta session', icon: UserRound },
    { id: 'acces', label: 'Clés et machines', hint: 'Qui peut envoyer ou lire tes données', icon: KeyRound },
    { id: 'donnees', label: 'Import et export', hint: 'Tes données t’appartiennent : reprends-les quand tu veux', icon: FileInput },
  ] },
  { title: 'Partage', items: [
    { id: 'rapports', label: 'Rapports', hint: 'Un email court, à la fréquence que tu choisis', icon: Bell },
    { id: 'profil', label: 'Profil et badges', hint: 'Tout est privé tant que tu n’actives rien', icon: Globe },
  ] },
  { title: 'Outils', items: [
    { id: 'applications', label: 'Applications', hint: 'Tickwise sur ton téléphone, dans ton éditeur et ton navigateur', icon: MonitorSmartphone },
    { id: 'integrations', label: 'Intégrations', hint: 'GitHub, GitLab, Slack et ton agenda', icon: Blocks },
    { id: 'assistant', label: 'Assistant et MCP', hint: 'Ton modèle, ta clé, et l’accès pour tes agents', icon: BrainCircuit },
    { id: 'developpeurs', label: 'Développeurs', hint: 'Webhooks signés et applications OAuth', icon: Webhook },
  ] },
]);
export const SETTINGS: SettingsItem[] = SETTINGS_GROUPS.flatMap((group) => group.items);
