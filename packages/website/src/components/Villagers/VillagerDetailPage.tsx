import { ArrowLeftIcon } from '@heroicons/react/16/solid';
import { FilmIcon, UserIcon } from '@heroicons/react/24/outline';
import type { ReactNode } from 'react';
import { useLocale, useTranslations } from 'use-intl';
import type { GameDateIn } from '../../generated/stardew-valley-api/types.gen';
import { useMovieNames, useVillager } from '../../hooks/useGameData';
import { useGameNames } from '../../hooks/useGameNames';
import { isEmptyTastes } from '../../lib/gifts';
import { localizedName } from '../../lib/i18n';
import { type Locale, localizedText } from '../../lib/locale';
import { hasMovieTastes, type MovieTastes } from '../../lib/villagers';
import { GameIcon } from '../GameIcon';
import { GiftTastes } from '../GiftTastes';
import { LocaleLink } from '../LocaleLink';
import { SkeletonPage } from '../Skeleton';
import { CARD } from '../styles';
import { useLabels } from '../useLabels';
import { BirthdayCountdown } from './VillagerCard';

// Header and rows adapted from Tailwind Plus data-display/description-lists/01-left-aligned.jsx,
// like the event page.

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="px-4 py-4 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-0">
    <dt className="text-sm/6 font-medium text-gray-900 dark:text-gray-100">
      {label}
    </dt>
    <dd className="mt-1 text-sm/6 text-gray-700 sm:col-span-2 sm:mt-0 dark:text-gray-400">
      {children}
    </dd>
  </div>
);

const BackToVillagers = () => {
  const t = useTranslations('villagers.detail');
  return (
    <LocaleLink
      to="/{-$locale}/villagers"
      className="inline-flex items-center gap-1 text-sm font-medium text-green-700 hover:text-green-600 dark:text-green-400 dark:hover:text-green-300"
    >
      <ArrowLeftIcon aria-hidden="true" className="size-4" />
      {t('back')}
    </LocaleLink>
  );
};

const NameList = ({
  title,
  ids,
  nameOf,
  movie,
}: {
  title: string;
  ids: string[];
  nameOf: (id: string) => string;
  movie?: boolean;
}) =>
  ids.length === 0 ? null : (
    <div>
      <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
        {title}
      </h3>
      <ul className="mt-2 space-y-1.5">
        {ids.map((id) => (
          <li
            key={id}
            className="flex items-center gap-x-2 text-sm text-gray-700 dark:text-gray-300"
          >
            <GameIcon
              id={movie ? '' : id}
              label={nameOf(id)}
              size="sm"
              fallback={movie ? FilmIcon : undefined}
            />
            {nameOf(id)}
          </li>
        ))}
      </ul>
    </div>
  );

const MovieSection = ({ tastes }: { tastes: MovieTastes }) => {
  const t = useTranslations('villagers.detail');
  const locale = useLocale() as Locale;
  const { nameOf } = useGameNames();
  const movies = useMovieNames();
  const movieName = (id: string) =>
    localizedText(movies.data?.[id], locale) ?? nameOf(id);
  return (
    <section className={CARD}>
      <h2 className="text-base font-semibold text-gray-900 dark:text-white">
        {t('movies')}
      </h2>
      {hasMovieTastes(tastes) ? (
        <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2">
          <NameList
            title={t('lovedMovies')}
            ids={tastes.loved.movies}
            nameOf={movieName}
            movie
          />
          <NameList
            title={t('likedMovies')}
            ids={tastes.liked.movies}
            nameOf={movieName}
            movie
          />
          <NameList
            title={t('lovedSnacks')}
            ids={tastes.loved.snacks}
            nameOf={nameOf}
          />
          <NameList
            title={t('likedSnacks')}
            ids={tastes.liked.snacks}
            nameOf={nameOf}
          />
        </div>
      ) : (
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
          {t('noMovies')}
        </p>
      )}
    </section>
  );
};

/** One villager: birthday, marriage, every gift taste and the movie theater tastes. */
export const VillagerDetailPage = ({
  villagerId,
  today,
}: {
  villagerId: string;
  today: GameDateIn;
}) => {
  const t = useTranslations('villagers.detail');
  const locale = useLocale() as Locale;
  const labels = useLabels();
  const tv = useTranslations('villagers');
  const { data, isPending, isError, notFound } = useVillager(villagerId);

  if (isPending) return <SkeletonPage label={tv('loading')} rows={6} />;
  if (isError || !data) {
    return (
      <div className="space-y-6">
        <BackToVillagers />
        <p className="text-sm text-red-700 dark:text-red-400">
          {notFound || !isError ? t('notFound') : t('loadError')}
        </p>
      </div>
    );
  }
  const { villager, gifts, movies } = data;
  const name = localizedName(villager.name, locale) || villager.id;

  return (
    <div className="space-y-6">
      <BackToVillagers />
      <h1 className="flex items-center gap-3 text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
        <GameIcon
          id={villager.id}
          label={name}
          size="lg"
          fallback={UserIcon}
          className="rounded-full bg-gray-100 dark:bg-white/5"
        />
        {name}
      </h1>
      <div className="border-t border-gray-100 dark:border-white/10">
        <dl className="divide-y divide-gray-100 dark:divide-white/10">
          <Row label={t('birthday')}>
            {villager.birthday ? (
              <span className="flex flex-wrap items-baseline gap-x-2">
                {labels.eventDays(villager.birthday)}
                <BirthdayCountdown villager={villager} today={today} />
              </span>
            ) : (
              '—'
            )}
          </Row>
          <Row label={t('status')}>
            {villager.marriageable ? tv('marriageable') : t('notMarriageable')}
          </Row>
        </dl>
      </div>
      <section className={CARD}>
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">
          {t('gifts')}
        </h2>
        <div className="mt-4">
          {isEmptyTastes(gifts) ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t('noGifts')}
            </p>
          ) : (
            <GiftTastes tastes={gifts} />
          )}
        </div>
      </section>
      <MovieSection tastes={movies} />
    </div>
  );
};
