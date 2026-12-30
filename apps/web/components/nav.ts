import { words } from '@tickwise/core';
import { Bot, CalendarDays, ChartColumn, FolderGit2, LayoutDashboard, MessagesSquare, ReceiptText, Settings2, Target, Trophy, UsersRound, type LucideIcon } from 'lucide-react';

export interface NavItem { href: string; label: string; icon: LucideIcon }
export const NAV_GROUPS: { title: string; items: NavItem[] }[] = words([
  { title: 'Mesurer', items: [
    { href: '/app', label: 'Accueil', icon: LayoutDashboard },
    { href: '/app/journal', label: 'Journal', icon: CalendarDays },
    { href: '/app/analyse', label: 'Analyse', icon: ChartColumn },
    { href: '/app/projets', label: 'Projets', icon: FolderGit2 },
    { href: '/app/agents', label: 'Agents', icon: Bot },
    { href: '/app/objectifs', label: 'Objectifs', icon: Target },
  ] },
  { title: 'Comprendre et partager', items: [
    { href: '/app/assistant', label: 'Assistant', icon: MessagesSquare },
    { href: '/app/classements', label: 'Classements', icon: Trophy },
    { href: '/app/equipe', label: 'Équipe', icon: UsersRound },
    { href: '/app/factures', label: 'Factures', icon: ReceiptText },
    { href: '/app/reglages', label: 'Réglages', icon: Settings2 },
  ] },
]);
export const NAV: NavItem[] = NAV_GROUPS.flatMap((group) => group.items);
/** The four screens at the bottom on a phone. The rest is in the menu. */
const DOCK_PATHS = ['/app', '/app/projets', '/app/agents', '/app/objectifs'];
export const DOCK = NAV.filter((item) => DOCK_PATHS.includes(item.href));
export const BEYOND_DOCK = NAV.filter((item) => !DOCK_PATHS.includes(item.href));

export const isActive = (pathname: string, href: string) => (href === '/app' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
