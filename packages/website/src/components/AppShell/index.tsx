import {
  Disclosure,
  DisclosureButton,
  DisclosurePanel,
  Menu,
  MenuButton,
  MenuItem,
  MenuItems,
  useClose,
} from '@headlessui/react';
import {
  Bars3Icon,
  UserCircleIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { useLocation } from '@tanstack/react-router';
import clsx from 'clsx';
import {
  type PropsWithChildren,
  type ReactNode,
  useEffect,
  useRef,
} from 'react';
import { useTranslations } from 'use-intl';
import { Footer } from '../Footer';
import { LanguageSwitcher } from '../LanguageSwitcher';
import { LocaleLink } from '../LocaleLink';
import { ThemeToggle } from '../ThemeToggle';
import { NavGroupMenu } from './NavGroupMenu';
import { NAV_GROUPS, type NavLink, TODAY_LINK } from './navigation';

// Adapted from Tailwind Plus application-ui-v4/react/application-shells/stacked/01-with-bottom-border.jsx
// (links grouped in flyout menus, see NavGroupMenu).
/** Closes the open mobile panel when the page changes from outside it (the search, a link). */
const CloseOnNavigate = () => {
  const close = useClose();
  const { pathname } = useLocation();
  const openedOn = useRef(pathname);
  useEffect(() => {
    if (pathname !== openedOn.current) close();
  }, [pathname, close]);
  return null;
};

const MobileLink = ({
  link,
  isCurrent,
}: {
  link: NavLink;
  isCurrent: (to: string) => boolean;
}) => {
  const t = useTranslations('nav');
  return (
    <DisclosureButton
      as={LocaleLink}
      to={link.to}
      search={isCurrent(link.to) ? true : undefined}
      aria-current={isCurrent(link.to) ? 'page' : undefined}
      className={clsx(
        isCurrent(link.to)
          ? 'border-green-600 bg-green-50 text-green-700 dark:border-green-500 dark:bg-green-600/10 dark:text-green-300'
          : 'border-transparent text-gray-600 hover:border-gray-300 hover:bg-gray-50 hover:text-gray-800 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-200',
        'block border-l-4 py-2 pr-4 pl-3 text-base font-medium',
      )}
    >
      {t(link.key)}
    </DisclosureButton>
  );
};

type AppShellProps = PropsWithChildren<{
  userName?: string;
  onSignOut: () => void;
  /** Set for guests: the user menu becomes an "Entrar" button. */
  onSignIn?: () => void;
  /** Game day control, in a strip under the bar. */
  dayNav?: ReactNode;
  /** Save status, beside the game day control. */
  status?: ReactNode;
  /** Search trigger, shown in the bar at every width. */
  search?: ReactNode;
}>;

export const AppShell = ({
  userName,
  onSignOut,
  onSignIn,
  dayNav,
  status,
  search,
  children,
}: AppShellProps) => {
  const { pathname } = useLocation();
  const t = useTranslations('nav');
  const tAuth = useTranslations('auth');
  // Compare without the locale prefix so `/en/farming` marks the same item as `/farming`.
  const withoutLocale = (path: string) =>
    path.replace(/^(\/en|\/\{-\$locale\})(?=\/|$)/, '') || '/';
  const isCurrent = (to: string) =>
    withoutLocale(pathname) === withoutLocale(to);

  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-gray-900">
      <Disclosure
        as="nav"
        className="border-b border-gray-200 bg-white dark:border-white/10 dark:bg-gray-900"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 justify-between">
            <div className="flex">
              <div className="flex shrink-0 items-center">
                <span className="text-lg font-bold text-green-700 dark:text-green-400">
                  Stardew Helper
                </span>
              </div>
              <div className="hidden md:-my-px md:ml-6 md:flex md:space-x-6">
                <LocaleLink
                  to={TODAY_LINK.to}
                  aria-current={isCurrent(TODAY_LINK.to) ? 'page' : undefined}
                  className={clsx(
                    isCurrent(TODAY_LINK.to)
                      ? 'border-green-600 text-gray-900 dark:border-green-500 dark:text-white'
                      : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700 dark:text-gray-400 dark:hover:border-white/20 dark:hover:text-gray-200',
                    'inline-flex items-center border-b-2 px-1 pt-1 text-sm font-medium',
                  )}
                >
                  {t(TODAY_LINK.key)}
                </LocaleLink>
                {NAV_GROUPS.map((group, index) => (
                  <NavGroupMenu
                    key={group.key}
                    group={group}
                    isCurrent={isCurrent}
                    align={index === NAV_GROUPS.length - 1 ? 'right' : 'left'}
                  />
                ))}
              </div>
            </div>
            {/* Rendered once for every width, so its shortcut and dialog are never duplicated. */}
            <div className="flex items-center gap-x-2 md:ml-6 md:gap-x-3">
              {search}
              <div className="hidden md:flex md:items-center">
                <div className="flex items-center gap-3">
                  <LanguageSwitcher />
                  <ThemeToggle />
                </div>
                {onSignIn ? (
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="ml-3 rounded-md bg-green-600 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-green-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600 dark:bg-green-500 dark:shadow-none dark:hover:bg-green-400"
                  >
                    {tAuth('signIn')}
                  </button>
                ) : (
                  <Menu as="div" className="relative ml-3">
                    <MenuButton
                      aria-label={t('openUserMenu')}
                      title={t('openUserMenu')}
                      className="relative flex max-w-xs items-center rounded-full text-gray-400 hover:text-gray-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600 dark:hover:text-white"
                    >
                      <span className="absolute -inset-1.5" />
                      <UserCircleIcon aria-hidden="true" className="size-8" />
                    </MenuButton>
                    <MenuItems
                      transition
                      className="absolute right-0 z-10 mt-2 w-48 origin-top-right rounded-md bg-white py-1 shadow-lg outline outline-black/5 transition data-closed:scale-95 data-closed:transform data-closed:opacity-0 data-enter:duration-200 data-enter:ease-out data-leave:duration-75 data-leave:ease-in dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10"
                    >
                      {userName && (
                        <div className="px-4 py-2 text-sm text-gray-500 dark:text-gray-400">
                          {userName}
                        </div>
                      )}
                      <MenuItem>
                        <button
                          type="button"
                          onClick={onSignOut}
                          className="block w-full px-4 py-2 text-left text-sm text-gray-700 data-focus:bg-gray-100 data-focus:outline-hidden dark:text-gray-300 dark:data-focus:bg-white/5"
                        >
                          {t('signOut')}
                        </button>
                      </MenuItem>
                    </MenuItems>
                  </Menu>
                )}
              </div>
              <div className="-mr-2 flex items-center gap-2 md:hidden">
                <LanguageSwitcher />
                <ThemeToggle />
                <DisclosureButton
                  aria-label={t('openMainMenu')}
                  title={t('openMainMenu')}
                  className="group relative inline-flex items-center justify-center rounded-md bg-white p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-500 focus:outline-2 focus:outline-offset-2 focus:outline-green-600 dark:bg-gray-900 dark:hover:bg-white/5 dark:hover:text-white"
                >
                  <span className="absolute -inset-0.5" />
                  <Bars3Icon
                    aria-hidden="true"
                    className="block size-6 group-data-open:hidden"
                  />
                  <XMarkIcon
                    aria-hidden="true"
                    className="hidden size-6 group-data-open:block"
                  />
                </DisclosureButton>
              </div>
            </div>
          </div>
        </div>
        {dayNav && (
          <div className="flex justify-center border-t border-gray-200 px-2 py-2 sm:px-4 dark:border-white/10">
            {/* The status hangs to the right of the centered control, so the arrows never
                move when it appears between quick clicks. */}
            <div className="relative flex items-center">
              {dayNav}
              {status && (
                <div className="absolute inset-y-0 left-full ml-1.5 flex items-center">
                  {status}
                </div>
              )}
            </div>
          </div>
        )}

        <DisclosurePanel className="md:hidden">
          <CloseOnNavigate />
          <div data-testid="nav-mobile" className="space-y-1 pt-2 pb-3">
            <MobileLink link={TODAY_LINK} isCurrent={isCurrent} />
            {NAV_GROUPS.map((group) => (
              <div key={group.key}>
                <p className="px-4 pt-4 pb-1 text-xs font-semibold text-gray-500 uppercase dark:text-gray-400">
                  {t(`groups.${group.key}`)}
                </p>
                {group.links.map((link) => (
                  <MobileLink
                    key={link.key}
                    link={link}
                    isCurrent={isCurrent}
                  />
                ))}
              </div>
            ))}
          </div>
          <div className="border-t border-gray-200 pt-4 pb-3 dark:border-gray-700">
            {onSignIn ? (
              <DisclosureButton
                as="button"
                type="button"
                onClick={onSignIn}
                className="block w-full px-4 py-2 text-left text-base font-medium text-green-700 hover:bg-gray-100 dark:text-green-400 dark:hover:bg-white/5"
              >
                {tAuth('signIn')}
              </DisclosureButton>
            ) : (
              <>
                {userName && (
                  <div className="px-4 text-base font-medium text-gray-800 dark:text-white">
                    {userName}
                  </div>
                )}
                <div className="mt-3 space-y-1">
                  <DisclosureButton
                    as="button"
                    type="button"
                    onClick={onSignOut}
                    className="block w-full px-4 py-2 text-left text-base font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-800 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-200"
                  >
                    {t('signOut')}
                  </DisclosureButton>
                </div>
              </>
            )}
          </div>
        </DisclosurePanel>
      </Disclosure>

      <main className="flex-1 py-6 sm:py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">{children}</div>
      </main>
      <Footer />
    </div>
  );
};

export default AppShell;
