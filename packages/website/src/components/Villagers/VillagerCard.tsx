import { CakeIcon, HeartIcon } from '@heroicons/react/20/solid';
import { UserIcon } from '@heroicons/react/24/outline';
import clsx from 'clsx';
import { useLocale, useTranslations } from 'use-intl';
import type { GameDateIn } from '../../generated/stardew-valley-api/types.gen';
import { localizedName } from '../../lib/i18n';
import type { Locale } from '../../lib/locale';
import { daysUntilBirthday, type Villager } from '../../lib/villagers';
import { GameIcon } from '../GameIcon';
import { LocaleLink } from '../LocaleLink';
import { useLabels } from '../useLabels';

// Adapted from Tailwind Plus lists/grid-lists/01-contact-cards-with-small-portrait.jsx
// (the whole card links to the villager page).

/** "Birthday today!", "Birthday tomorrow", "Birthday in 5 days"; soon (≤ 7 days) is highlighted. */
export const BirthdayCountdown = ({
  villager,
  today,
}: {
  villager: Villager;
  today: GameDateIn;
}) => {
  const t = useTranslations('villagers');
  if (!villager.birthday) return null;
  const days = daysUntilBirthday(today, villager.birthday);
  return (
    <span
      className={clsx(
        'text-xs font-medium',
        days === 0
          ? 'text-rose-600 dark:text-rose-400'
          : days <= 7
            ? 'text-amber-700 dark:text-amber-400'
            : 'text-gray-500 dark:text-gray-400',
      )}
    >
      {days === 0 ? t('birthdayToday') : t('birthdayIn', { days })}
    </span>
  );
};

export const VillagerCard = ({
  villager,
  today,
}: {
  villager: Villager;
  today: GameDateIn;
}) => {
  const locale = useLocale() as Locale;
  const t = useTranslations('villagers');
  const labels = useLabels();
  const name = localizedName(villager.name, locale) || villager.id;
  return (
    <li className="col-span-1 rounded-lg bg-white shadow-sm hover:bg-gray-50 dark:bg-gray-800/50 dark:shadow-none dark:outline dark:-outline-offset-1 dark:outline-white/10 dark:hover:bg-gray-800">
      <LocaleLink
        to="/{-$locale}/villagers/$id"
        params={{ id: villager.id }}
        className="flex w-full items-center justify-between gap-x-4 rounded-lg p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-x-2">
            <h3 className="truncate text-sm font-medium text-gray-900 dark:text-white">
              {name}
            </h3>
            {villager.marriageable && (
              <span
                className="inline-flex shrink-0 items-center gap-x-1 rounded-full bg-rose-50 px-1.5 py-0.5 text-xs font-medium text-rose-700 inset-ring inset-ring-rose-600/20 dark:bg-rose-500/10 dark:text-rose-400 dark:inset-ring-rose-500/20"
                title={t('marriageable')}
              >
                <HeartIcon aria-hidden="true" className="size-3" />
                <span className="sr-only sm:not-sr-only">
                  {t('marriageable')}
                </span>
              </span>
            )}
          </div>
          <p className="mt-1 flex items-center gap-x-1 text-sm text-gray-500 dark:text-gray-400">
            <CakeIcon aria-hidden="true" className="size-4 shrink-0" />
            {villager.birthday
              ? labels.eventDays(villager.birthday)
              : t('noBirthday')}
          </p>
          <BirthdayCountdown villager={villager} today={today} />
        </div>
        <GameIcon
          id={villager.id}
          label={name}
          size="lg"
          fallback={UserIcon}
          className="rounded-full bg-gray-100 dark:bg-white/5"
        />
      </LocaleLink>
    </li>
  );
};
