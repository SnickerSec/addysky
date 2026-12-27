import { BookOpen, Compass, GraduationCap, Target, Telescope, type LucideIcon } from 'lucide-react';

export interface NavItem {
  href: string;
  /** Short label for the phone tab bar. */
  label: string;
  /** Label for the wider desktop bar. */
  longLabel: string;
  Icon: LucideIcon;
  /** Pages that belong to this tab, so it stays highlighted on them. */
  match: (pathname: string) => boolean;
}

const isPractice = (p: string) => ['/course/practice', '/course/exam'].some((r) => p.startsWith(r));

/** The main menu, shared by the phone tab bar and the desktop header. The UA course comes first. */
export const NAV_ITEMS: NavItem[] = [
  {
    href: '/course',
    label: 'Course',
    longLabel: 'AY 101 & 102',
    Icon: GraduationCap,
    // The guide and its lab activities; practice sets and exams have their own tab.
    match: (p) => p.startsWith('/course') && !isPractice(p),
  },
  {
    href: '/course/practice',
    label: 'Practice',
    longLabel: 'Practice',
    Icon: Target,
    match: isPractice,
  },
  {
    href: '/',
    label: 'Topics',
    longLabel: 'Topics',
    Icon: BookOpen,
    match: (p) => p === '/' || ['/start', '/case'].some((r) => p.startsWith(r)),
  },
  {
    href: '/daily',
    label: 'Daily',
    longLabel: 'Daily Sky',
    Icon: Telescope,
    match: (p) => p.startsWith('/daily'),
  },
  {
    href: '/explore',
    label: 'Explore',
    longLabel: 'Explore',
    Icon: Compass,
    // The star map, atlas, simulators and games.
    match: (p) => ['/explore', '/sky', '/atlas', '/sandbox', '/spire', '/clash'].some((r) => p.startsWith(r)),
  },
];

/** Where the logo and the installed app open. */
export const HOME_HREF = '/course';
