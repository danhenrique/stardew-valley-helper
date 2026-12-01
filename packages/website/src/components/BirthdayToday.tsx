import { TagIcon } from '@heroicons/react/20/solid';
import { useState } from 'react';
import { useLocale, useTranslations } from 'use-intl';
import { useVillagerGifts } from '../hooks/useGameData';
import { useGameNames } from '../hooks/useGameNames';
import type { FixedEvent } from '../lib/events';
import { localizedName } from '../lib/i18n';
import { BirthdayGiftsModal } from './BirthdayGiftsModal';
import { GameIcon } from './GameIcon';
import { LocaleLink } from './LocaleLink';
import { SkeletonList } from './Skeleton';
import { CARD } from './styles';

// `py-2` gives the footer actions a finger-sized target on phones.
const FOOTER_ACTION =
  'py-2 text-green-700 hover:text-green-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600 dark:text-green-400 dark:hover:text-green-300';

/** Loved gifts shown on the card; the rest is one click away in the gifts modal. */
export const LOVED_LIMIT = 8;

// Card with a header and footer links, in the style of the other home cards (`CARD`); the gift
// chips follow Tailwind Plus application-ui-v4/react/elements/badges (gray, with an icon).
export const BirthdayToday = ({ event }: { event: FixedEvent }) => {
  const t = useTranslations('today');
  const locale = useLocale();
  const { nameOf } = useGameNames();
  const { status, tastes } = useVillagerGifts(event.refId);
  const [modalOpen, setModalOpen] = useState(false);
  const name = localizedName(event.name, locale);
  const loved = tastes.loves;
  const shown = loved.slice(0, LOVED_LIMIT);
  const hidden = loved.length - shown.length;

  return (
    <section className={CARD}>
      <div className="flex items-center gap-x-3">
        <GameIcon id={event.refId} label={name} decorative size="lg" />
        <h2 className="text-base/7 font-semibold text-gray-900 dark:text-white">
          {t('birthdayOf', { name })}
        </h2>
      </div>
      <div className="mt-4">
        {status === 'pending' ? (
          <SkeletonList label={t('giftsLoading')} rows={2} />
        ) : status === 'error' ? (
          <p className="text-sm text-red-700 dark:text-red-400">
            {t('giftsError')}
          </p>
        ) : loved.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {t('noLovedGifts')}
          </p>
        ) : (
          <>
            <h3
              id={`loved-${event.id}`}
              className="text-sm font-medium text-gray-500 dark:text-gray-400"
            >
              {t('lovedGifts')}
            </h3>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <ul aria-labelledby={`loved-${event.id}`} className="contents">
                {shown.map((entry) => (
                  <li
                    key={`${entry.kind}:${entry.id}`}
                    className="inline-flex items-center gap-x-1.5 rounded-md bg-gray-50 px-2 py-1 text-sm text-gray-700 inset-ring inset-ring-gray-500/10 dark:bg-white/5 dark:text-gray-300 dark:inset-ring-white/10"
                  >
                    <GameIcon
                      id={entry.id}
                      label={nameOf(entry.id)}
                      decorative
                      size="sm"
                      fallback={entry.kind === 'category' ? TagIcon : undefined}
                    />
                    {nameOf(entry.id)}
                  </li>
                ))}
              </ul>
              {hidden > 0 && (
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="rounded-md px-2 py-1 text-sm font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-white"
                >
                  {t('moreGifts', { count: hidden })}
                </button>
              )}
            </div>
          </>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-6 text-sm font-semibold">
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className={FOOTER_ACTION}
        >
          {t('allGifts')}
        </button>
        <LocaleLink
          to="/{-$locale}/villagers/$id"
          params={{ id: event.refId }}
          className={FOOTER_ACTION}
        >
          {t('villagerPage')}
        </LocaleLink>
      </div>
      <BirthdayGiftsModal
        event={event}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
      />
    </section>
  );
};
