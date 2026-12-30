import { words } from '@tickwise/core';
import { Bot, CalendarDays, ChartColumn, FolderGit2, LayoutDashboard, MessagesSquare, ReceiptText, Settings2, Target, Trophy, UsersRound, type LucideIcon } from 'lucide-react';

export interface NavItem { href: string; label: string; icon: LucideIcon }
export const NAV_GROUPS: { title: string; items: NavItem[] }[] = words([
  { title: 'Measure', items: [
    { href: '/app', label: 'Home', icon: LayoutDashboard },
    { href: '/app/journal', label: 'Journal', icon: CalendarDays },
    { href: '/app/analysis', label: 'Analysis', icon: ChartColumn },
    { href: '/app/projects', label: 'Projects', icon: FolderGit2 },
    { href: '/app/agents', label: 'Agents', icon: Bot },
    { href: '/app/goals', label: 'Goals', icon: Target },
  ] },
  { title: 'Understand and share', items: [
    { href: '/app/assistant', label: 'Assistant', icon: MessagesSquare },
    { href: '/app/leaderboards', label: 'Leaderboards', icon: Trophy },
    { href: '/app/team', label: 'Team', icon: UsersRound },
    { href: '/app/invoices', label: 'Invoices', icon: ReceiptText },
    { href: '/app/settings', label: 'Settings', icon: Settings2 },
  ] },
]);
export const NAV: NavItem[] = NAV_GROUPS.flatMap((group) => group.items);
/** The four screens at the bottom on a phone. The rest is in the menu. */
const DOCK_PATHS = ['/app', '/app/projects', '/app/agents', '/app/goals'];
export const DOCK = NAV.filter((item) => DOCK_PATHS.includes(item.href));
export const BEYOND_DOCK = NAV.filter((item) => !DOCK_PATHS.includes(item.href));

export const isActive = (pathname: string, href: string) => (href === '/app' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
