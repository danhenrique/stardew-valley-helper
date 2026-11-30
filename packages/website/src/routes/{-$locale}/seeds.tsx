import { createFileRoute, useSearch } from '@tanstack/react-router';
import { useCallback } from 'react';
import { useTranslations } from 'use-intl';
import { useLocaleNavigate } from '../../components/LocaleLink';
import { SeedCatalog } from '../../components/SeedCatalog';
import { SkeletonList } from '../../components/Skeleton';
import { useMe, usePlantables } from '../../hooks/useGameData';

/** The `id` search param: a seed to show and highlight once (the search links here). */
export const parseSeedSearch = (
  search: Record<string, unknown>,
): { id?: string } =>
  typeof search['id'] === 'string' && search['id'] !== ''
    ? { id: search['id'] }
    : {};

export const Route = createFileRoute('/{-$locale}/seeds')({
  validateSearch: parseSeedSearch,
  component: SeedsPage,
});

function SeedsPage() {
  const t = useTranslations('seeds');
  const { id } = parseSeedSearch(useSearch({ strict: false }));
  const navigate = useLocaleNavigate();
  // Cleared after highlighting, so changing the filters later does not jump back to the seed.
  const clearLink = useCallback(
    () => navigate({ to: '/{-$locale}/seeds', search: {}, replace: true }),
    [navigate],
  );
  const plantables = usePlantables();
  const me = useMe();
  const season = me.data?.profile.currentDate.season ?? 'spring';

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
        {t('title')}
      </h1>
      {plantables.isPending ? (
        <SkeletonList label={t('loading')} rows={6} />
      ) : plantables.isError ? (
        <p className="text-sm text-red-700">{t('loadError')}</p>
      ) : (
        <SeedCatalog
          key={season}
          plantables={plantables.data}
          initialSeason={season}
          currentSeason={season}
          currentDay={me.data?.profile.currentDate.day ?? 1}
          agriculturist={me.data?.profile.agriculturist ?? false}
          artisan={me.data?.profile.artisan ?? false}
          highlightId={id}
          onHighlighted={clearLink}
        />
      )}
    </div>
  );
}
