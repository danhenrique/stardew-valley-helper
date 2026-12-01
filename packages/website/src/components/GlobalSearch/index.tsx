import { MagnifyingGlassIcon } from '@heroicons/react/20/solid';
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'use-intl';
import {
  useFish,
  useFixedEvents,
  useMe,
  usePlantables,
  useShops,
  useVillagers,
} from '../../hooks/useGameData';
import { useSession } from '../../hooks/useSession';
import type { Locale } from '../../lib/locale';
import { shortcutModifier } from '../../lib/platform';
import {
  loadRecent,
  pushRecent,
  resolveRecent,
  type SearchAction,
  type SearchEntry,
  saveRecent,
} from '../../lib/search';
import {
  actionEntries,
  festivalEntries,
  fishEntries,
  seedEntries,
  shopEntries,
  villagerEntries,
} from '../../lib/searchEntries';
import { ALL_NAV_LINKS, groupOf } from '../AppShell/navigation';
import { useLocaleNavigate } from '../LocaleLink';
import { MachineDrawer } from '../MachineDrawer';
import { PlantingDrawer } from '../PlantingDrawer';
import { SearchPalette } from './SearchPalette';
import { useSearchShortcut } from './useSearchShortcut';

type Sources = { entries: SearchEntry[]; loading: boolean; failed: boolean };

/**
 * Loads the game data the search needs. Mounted only once the palette has opened, so pages
 * that never search never fetch it (the queries stay cached afterwards).
 */
const SearchSources = ({
  children,
}: {
  children: (sources: Sources) => ReactNode;
}) => {
  const locale = useLocale() as Locale;
  const me = useMe();
  const villagers = useVillagers();
  const fish = useFish();
  const plantables = usePlantables();
  const shops = useShops();
  const events = useFixedEvents();
  const profile = me.data?.profile;

  const entries = useMemo(
    () => [
      ...villagerEntries(villagers.data ?? []),
      ...fishEntries(fish.data ?? [], locale),
      ...seedEntries(plantables.data ?? []),
      ...(profile
        ? shopEntries(shops.data ?? [], {
            today: profile.currentDate,
            events: events.data ?? [],
            progress: {
              communityCenterRestored: profile.communityCenterRestored,
              keyToTown: profile.keyToTown,
              boatRepaired: profile.boatRepaired,
              rainToday: profile.rainToday,
            },
          })
        : []),
      ...festivalEntries(events.data ?? []),
    ],
    [
      villagers.data,
      fish.data,
      plantables.data,
      shops.data,
      events.data,
      profile,
      locale,
    ],
  );
  const queries = [me, villagers, fish, plantables, shops, events];
  return children({
    entries,
    loading: queries.some((q) => q.isPending),
    failed: queries.some((q) => q.isError),
  });
};

/** Search button for the bar, the Ctrl+K / ⌘K / `/` shortcuts, the palette and its add drawers. */
export const GlobalSearch = () => {
  const t = useTranslations('search');
  const tn = useTranslations('nav');
  const navigate = useLocaleNavigate();
  const me = useMe();
  const profile = me.data?.profile;
  const [open, setOpen] = useState(false);
  const [started, setStarted] = useState(false);
  const [recentRefs, setRecentRefs] = useState(loadRecent);
  const [drawer, setDrawer] = useState<SearchAction | null>(null);
  // Each drawer mounts on first use and stays, so it can animate closed.
  const [usedDrawers, setUsedDrawers] = useState<SearchAction[]>([]);

  const openPalette = useCallback(() => {
    setStarted(true);
    setOpen(true);
  }, []);
  useSearchShortcut(openPalette);

  // Only the UI language's messages are loaded, so pages and actions match that name only.
  const pages = useMemo<SearchEntry[]>(
    () =>
      ALL_NAV_LINKS.map((link) => {
        const label = tn(link.key);
        const group = groupOf(link.key);
        return {
          kind: 'page',
          id: link.key,
          names: { ptBr: label, en: label },
          ...(group && { detail: tn(`groups.${group}`) }),
          target: { to: link.to },
        };
      }),
    [tn],
  );
  // Guests cannot add plantings or machines (an account keeps them), so they get no actions.
  const guest = useSession().status === 'guest';
  const actions = useMemo(() => {
    if (guest) return [];
    const name = (action: SearchAction) => {
      const label = t(`actions.${action}`);
      return { ptBr: label, en: label };
    };
    return actionEntries({
      addPlanting: name('addPlanting'),
      addMachine: name('addMachine'),
    });
  }, [t, guest]);

  const choose = (entry: SearchEntry) => {
    const next = pushRecent(recentRefs, entry);
    saveRecent(next);
    setRecentRefs(next);
    setOpen(false);
    const { target } = entry;
    if ('action' in target) {
      if (!profile) return;
      setDrawer(target.action);
      if (!usedDrawers.includes(target.action)) {
        setUsedDrawers([...usedDrawers, target.action]);
      }
      return;
    }
    // Targets are built from route paths, so the untyped call stays within the route tree.
    (navigate as unknown as (options: typeof target) => Promise<void>)(target);
  };

  const key = shortcutModifier();

  return (
    <>
      <button
        type="button"
        onClick={openPalette}
        aria-label={t('button')}
        title={t('button')}
        className="inline-flex items-center gap-x-2 rounded-md p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600 lg:w-56 lg:bg-white lg:px-3 lg:py-1.5 lg:text-sm lg:text-gray-500 lg:outline-1 lg:-outline-offset-1 lg:outline-gray-300 dark:hover:bg-white/5 dark:hover:text-white lg:dark:bg-white/5 lg:dark:text-gray-400 lg:dark:outline-white/10"
      >
        <MagnifyingGlassIcon aria-hidden="true" className="size-5 lg:size-4" />
        <span className="hidden flex-auto text-left lg:block">
          {t('buttonHint')}
        </span>
        <kbd className="hidden font-sans text-xs text-gray-400 lg:block dark:text-gray-500">
          {t('shortcut', { key })}
        </kbd>
      </button>
      {started && (
        <SearchSources>
          {({ entries, loading, failed }) => (
            <SearchPalette
              open={open}
              onClose={() => setOpen(false)}
              entries={entries}
              recent={resolveRecent(recentRefs, [
                ...entries,
                ...pages,
                ...actions,
              ])}
              pages={pages}
              actions={actions}
              loading={loading}
              failed={failed}
              onChoose={choose}
            />
          )}
        </SearchSources>
      )}
      {profile && usedDrawers.includes('addPlanting') && (
        <PlantingDrawer
          open={drawer === 'addPlanting'}
          editing={null}
          profile={profile}
          onClose={() => setDrawer(null)}
        />
      )}
      {profile && usedDrawers.includes('addMachine') && (
        <MachineDrawer
          open={drawer === 'addMachine'}
          editing={null}
          profile={profile}
          onClose={() => setDrawer(null)}
        />
      )}
    </>
  );
};
