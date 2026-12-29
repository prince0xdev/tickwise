export const NAV = [
  { href: '/app', label: 'Accueil' },
  { href: '/app/projets', label: 'Projets' },
  { href: '/app/agents', label: 'Agents' },
  { href: '/app/objectifs', label: 'Objectifs' },
  { href: '/app/assistant', label: 'Assistant' },
  { href: '/app/equipe', label: 'Équipe' },
  { href: '/app/reglages', label: 'Réglages' },
] as const;

export const isActive = (pathname: string, href: string) => (href === '/app' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
