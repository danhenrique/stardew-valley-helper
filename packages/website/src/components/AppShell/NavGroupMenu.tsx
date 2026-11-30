import {
  CloseButton,
  Popover,
  PopoverButton,
  PopoverPanel,
} from '@headlessui/react';
import { ChevronDownIcon } from '@heroicons/react/20/solid';
import clsx from 'clsx';
import { useTranslations } from 'use-intl';
import { LocaleLink } from '../LocaleLink';
import type { NavGroup } from './navigation';

// Adapted from Tailwind Plus marketing-v4/react/elements/flyout-menus/05-simple-with-descriptions.jsx
// (with an icon per link, and the bar's underline on the button like the links beside it).
type NavGroupMenuProps = {
  group: NavGroup;
  isCurrent: (to: string) => boolean;
  /** Edge the panel lines up with; the last group opens leftwards so it fits from `md` up. */
  align?: 'left' | 'right';
};

export const NavGroupMenu = ({
  group,
  isCurrent,
  align = 'left',
}: NavGroupMenuProps) => {
  const t = useTranslations('nav');
  const current = group.links.some((link) => isCurrent(link.to));

  return (
    <Popover className="relative flex">
      <PopoverButton
        className={clsx(
          current
            ? 'border-green-600 text-gray-900 dark:border-green-500 dark:text-white'
            : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700 dark:text-gray-400 dark:hover:border-white/20 dark:hover:text-gray-200',
          'inline-flex items-center gap-x-1 border-b-2 px-1 pt-1 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600',
        )}
      >
        <span>{t(`groups.${group.key}`)}</span>
        <ChevronDownIcon aria-hidden="true" className="size-5" />
      </PopoverButton>

      <PopoverPanel
        transition
        data-testid={`nav-group-${group.key}`}
        className={clsx(
          align === 'right' ? 'right-0' : 'left-0',
          'absolute top-full z-20 mt-1 flex w-screen max-w-max bg-transparent transition data-closed:translate-y-1 data-closed:opacity-0 data-enter:duration-200 data-enter:ease-out data-leave:duration-150 data-leave:ease-in',
        )}
      >
        <div className="w-screen max-w-sm flex-auto rounded-3xl bg-white p-4 text-sm/6 shadow-lg outline-1 outline-gray-900/5 dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10">
          {group.links.map((link) => (
            <div
              key={link.key}
              className="group relative flex gap-x-4 rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-white/5"
            >
              <div className="mt-1 flex size-10 flex-none items-center justify-center rounded-lg bg-gray-50 group-hover:bg-white dark:bg-gray-700/50 dark:group-hover:bg-gray-700">
                <link.icon
                  aria-hidden="true"
                  className="size-6 text-gray-600 group-hover:text-green-600 dark:text-gray-400 dark:group-hover:text-white"
                />
              </div>
              <div>
                <CloseButton
                  as={LocaleLink}
                  to={link.to}
                  // The current page keeps its search (the open tab); others open fresh.
                  search={isCurrent(link.to) ? true : undefined}
                  aria-current={isCurrent(link.to) ? 'page' : undefined}
                  className="font-semibold text-gray-900 dark:text-white"
                >
                  {t(link.key)}
                  <span className="absolute inset-0" />
                </CloseButton>
                <p className="mt-1 text-gray-600 dark:text-gray-400">
                  {t(`descriptions.${link.key}`)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </PopoverPanel>
    </Popover>
  );
};
