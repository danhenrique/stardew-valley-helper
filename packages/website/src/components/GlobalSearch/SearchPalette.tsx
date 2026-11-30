import {
  Combobox,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
  Dialog,
  DialogBackdrop,
  DialogPanel,
} from '@headlessui/react';
import { MagnifyingGlassIcon } from '@heroicons/react/20/solid';
import {
  CalendarDaysIcon,
  FaceFrownIcon,
  PlusIcon,
  ShoppingBagIcon,
  Squares2X2Icon,
  UserIcon,
} from '@heroicons/react/24/outline';
import { Fish, Sprout } from 'lucide-react';
import { type ComponentType, type SVGProps, useState } from 'react';
import { useLocale, useTranslations } from 'use-intl';
import type { Locale } from '../../lib/locale';
import { localizedText } from '../../lib/locale';
import {
  isBlankQuery,
  type SearchEntry,
  type SearchHit,
  type SearchKind,
  searchEntries,
} from '../../lib/search';
import { GameIcon } from '../GameIcon';
import { useLabels } from '../useLabels';

// Adapted from Tailwind Plus application-ui-v4/react/navigation/command-palettes/08-with-groups.jsx
// (green focus, an icon and a second line per option, and the blank query lists shortcuts).

const KIND_ICONS: Record<SearchKind, ComponentType<SVGProps<SVGSVGElement>>> = {
  villager: UserIcon,
  fish: Fish,
  seed: Sprout,
  shop: ShoppingBagIcon,
  festival: CalendarDaysIcon,
  page: Squares2X2Icon,
  action: PlusIcon,
};

type Section = { key: string; title: string; hits: SearchHit[] };

type SearchPaletteProps = {
  open: boolean;
  onClose: () => void;
  /** Everything loaded so far. */
  entries: readonly SearchEntry[];
  recent: readonly SearchEntry[];
  pages: readonly SearchEntry[];
  actions: readonly SearchEntry[];
  loading: boolean;
  failed: boolean;
  onChoose: (entry: SearchEntry) => void;
};

const hitsOf = (entries: readonly SearchEntry[], locale: Locale) =>
  entries.map((entry) => ({
    entry,
    name: localizedText(entry.names, locale) ?? entry.id,
  }));

const Option = ({ hit }: { hit: SearchHit }) => {
  const labels = useLabels();
  const { entry } = hit;
  const Icon = KIND_ICONS[entry.kind];
  const detail = entry.detail ? labels.text(entry.detail) : undefined;
  const secondLine = [hit.otherName, detail].filter(Boolean).join(' · ');
  return (
    <ComboboxOption
      value={entry}
      className="group flex cursor-default items-center gap-x-3 px-4 py-2 select-none data-focus:bg-green-600 data-focus:text-white data-focus:outline-hidden dark:data-focus:bg-green-500"
    >
      {entry.iconId ? (
        <GameIcon id={entry.iconId} label={hit.name} decorative size="md" />
      ) : (
        <Icon
          aria-hidden="true"
          className="size-6 flex-none text-gray-400 group-data-focus:text-white dark:text-gray-500"
        />
      )}
      <span className="min-w-0 flex-auto">
        <span className="block truncate font-medium">{hit.name}</span>
        {secondLine && (
          <span className="block truncate text-gray-500 group-data-focus:text-green-100 dark:text-gray-400">
            {secondLine}
          </span>
        )}
      </span>
    </ComboboxOption>
  );
};

export const SearchPalette = ({
  open,
  onClose,
  entries,
  recent,
  pages,
  actions,
  loading,
  failed,
  onChoose,
}: SearchPaletteProps) => {
  const t = useTranslations('search');
  const locale = useLocale() as Locale;
  const [query, setQuery] = useState('');
  // Every opening starts blank: a new key remounts the combobox (and clears its input).
  const [openings, setOpenings] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setOpenings(openings + 1);
      setQuery('');
    }
  }
  const blank = isBlankQuery(query);

  const sections: Section[] = blank
    ? [
        {
          key: 'recent',
          title: t('groups.recent'),
          hits: hitsOf(recent, locale),
        },
        {
          key: 'action',
          title: t('groups.action'),
          hits: hitsOf(actions, locale),
        },
        { key: 'page', title: t('groups.page'), hits: hitsOf(pages, locale) },
      ].filter((section) => section.hits.length > 0)
    : searchEntries([...entries, ...pages, ...actions], query, locale).map(
        (group) => ({
          key: group.kind,
          title: t(`groups.${group.kind}`),
          hits: group.hits,
        }),
      );

  return (
    <Dialog transition className="relative z-30" open={open} onClose={onClose}>
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-gray-500/25 transition-opacity data-closed:opacity-0 data-enter:duration-300 data-enter:ease-out data-leave:duration-200 data-leave:ease-in dark:bg-gray-900/50"
      />
      <div className="fixed inset-0 z-10 w-screen overflow-y-auto p-2 sm:p-6 md:p-20">
        <DialogPanel
          transition
          className="mx-auto max-w-xl transform overflow-hidden rounded-xl bg-white shadow-2xl outline-1 outline-black/5 transition-all data-closed:scale-95 data-closed:opacity-0 data-enter:duration-300 data-enter:ease-out data-leave:duration-200 data-leave:ease-in dark:bg-gray-900 dark:-outline-offset-1 dark:outline-white/10"
        >
          <Combobox<SearchEntry | null>
            key={openings}
            onChange={(entry) => {
              if (entry) onChoose(entry);
            }}
          >
            <div className="grid grid-cols-1">
              <ComboboxInput
                autoFocus
                aria-label={t('inputLabel')}
                className="col-start-1 row-start-1 h-12 w-full pr-4 pl-11 text-base text-gray-900 outline-hidden placeholder:text-gray-400 sm:text-sm dark:bg-gray-900 dark:text-white dark:placeholder:text-gray-500"
                placeholder={t('placeholder')}
                onChange={(event) => setQuery(event.target.value)}
              />
              <MagnifyingGlassIcon
                className="pointer-events-none col-start-1 row-start-1 ml-4 size-5 self-center text-gray-500"
                aria-hidden="true"
              />
            </div>

            {sections.length > 0 && (
              <ComboboxOptions
                static
                as="ul"
                className="max-h-[60vh] scroll-pt-11 scroll-pb-2 space-y-2 overflow-y-auto pb-2 sm:max-h-96"
              >
                {sections.map((section) => (
                  <li key={section.key}>
                    <h2 className="bg-gray-100 px-4 py-2.5 text-xs font-semibold text-gray-900 dark:bg-white/5 dark:text-white">
                      {section.title}
                    </h2>
                    <ul className="mt-2 text-sm text-gray-800 dark:text-gray-300">
                      {section.hits.map((hit) => (
                        <Option
                          key={`${section.key}:${hit.entry.kind}:${hit.entry.id}`}
                          hit={hit}
                        />
                      ))}
                    </ul>
                  </li>
                ))}
              </ComboboxOptions>
            )}

            {!blank && sections.length === 0 && (
              <div className="border-t border-gray-100 px-6 py-14 text-center text-sm sm:px-14 dark:border-white/10">
                <FaceFrownIcon
                  className="mx-auto size-6 text-gray-400 dark:text-gray-500"
                  aria-hidden="true"
                />
                <p className="mt-4 font-semibold text-gray-900 dark:text-white">
                  {t('empty', { query: query.trim() })}
                </p>
                <p className="mt-2 text-gray-500 dark:text-gray-400">
                  {t('emptyHint')}
                </p>
              </div>
            )}

            {(loading || failed) && (
              <p className="border-t border-gray-100 px-4 py-2.5 text-xs text-gray-500 dark:border-white/10 dark:text-gray-400">
                {loading ? t('loading') : t('partial')}
              </p>
            )}
          </Combobox>
        </DialogPanel>
      </div>
    </Dialog>
  );
};
