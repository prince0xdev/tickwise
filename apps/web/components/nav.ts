import { Bot, FolderGit2, LayoutDashboard, MessagesSquare, Settings2, Target, UsersRound, type LucideIcon } from 'lucide-react';

export interface NavItem { href: string; label: string; icon: LucideIcon }
export const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  { title: 'Mesurer', items: [
    { href: '/app', label: 'Accueil', icon: LayoutDashboard },
    { href: '/app/projets', label: 'Projets', icon: FolderGit2 },
    { href: '/app/agents', label: 'Agents', icon: Bot },
    { href: '/app/objectifs', label: 'Objectifs', icon: Target },
  ] },
  { title: 'Partager et comprendre', items: [
    { href: '/app/assistant', label: 'Assistant', icon: MessagesSquare },
    { href: '/app/equipe', label: 'Équipe', icon: UsersRound },
    { href: '/app/reglages', label: 'Réglages', icon: Settings2 },
  ] },
];
export const NAV: NavItem[] = NAV_GROUPS.flatMap((group) => group.items);

export const isActive = (pathname: string, href: string) => (href === '/app' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
