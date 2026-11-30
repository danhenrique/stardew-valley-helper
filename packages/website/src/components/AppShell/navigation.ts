import {
  CalendarDaysIcon,
  MapIcon,
  ShoppingBagIcon,
  SparklesIcon,
  SunIcon,
  TrophyIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline';
import { Fish, Sprout } from 'lucide-react';
import type { ComponentType, SVGProps } from 'react';

export type NavKey =
  | 'today'
  | 'farming'
  | 'farm'
  | 'progress'
  | 'calendar'
  | 'seeds'
  | 'fish'
  | 'villagers'
  | 'shops';

export type NavPath =
  | '/{-$locale}'
  | '/{-$locale}/farming'
  | '/{-$locale}/farm'
  | '/{-$locale}/progress'
  | '/{-$locale}/calendar'
  | '/{-$locale}/seeds'
  | '/{-$locale}/fish'
  | '/{-$locale}/villagers'
  | '/{-$locale}/shops';

export type NavLink = {
  key: NavKey;
  to: NavPath;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
};

export type NavGroupKey = 'myFarm' | 'guide';

export type NavGroup = { key: NavGroupKey; links: readonly NavLink[] };

export const TODAY_LINK: NavLink = {
  key: 'today',
  to: '/{-$locale}',
  icon: SunIcon,
};

// Heroicons has no seed or fish icon, so those two come from Lucide (workspace rule).
export const NAV_GROUPS: readonly NavGroup[] = [
  {
    key: 'myFarm',
    links: [
      { key: 'farming', to: '/{-$locale}/farming', icon: SparklesIcon },
      { key: 'farm', to: '/{-$locale}/farm', icon: MapIcon },
      { key: 'progress', to: '/{-$locale}/progress', icon: TrophyIcon },
    ],
  },
  {
    key: 'guide',
    links: [
      { key: 'calendar', to: '/{-$locale}/calendar', icon: CalendarDaysIcon },
      { key: 'seeds', to: '/{-$locale}/seeds', icon: Sprout },
      { key: 'fish', to: '/{-$locale}/fish', icon: Fish },
      { key: 'villagers', to: '/{-$locale}/villagers', icon: UserGroupIcon },
      { key: 'shops', to: '/{-$locale}/shops', icon: ShoppingBagIcon },
    ],
  },
];

/** Today first, then every group's links in order. */
export const ALL_NAV_LINKS: readonly NavLink[] = [
  TODAY_LINK,
  ...NAV_GROUPS.flatMap((group) => group.links),
];

/** The group a link belongs to; undefined for Today. */
export const groupOf = (key: NavKey): NavGroupKey | undefined =>
  NAV_GROUPS.find((group) => group.links.some((link) => link.key === key))?.key;
