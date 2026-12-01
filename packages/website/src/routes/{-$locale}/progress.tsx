import { createFileRoute, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';
import { Toggle } from '../../components/form/Toggle';
import { useLocaleNavigate } from '../../components/LocaleLink';
import {
  AchievementsPanel,
  BundlesPanel,
  MonstersPanel,
  MuseumPanel,
  RecipesPanel,
  type TabProps,
} from '../../components/Progress/TrackerTabs';
import { RequireSignIn } from '../../components/SignInPrompt';
import { SkeletonList } from '../../components/Skeleton';
import {
  type UnderlineTab,
  UnderlineTabs,
} from '../../components/UnderlineTabs';
import { useProgress, useToggleProgress } from '../../hooks/useProgress';
import {
  loadProgressPrefs,
  type ProgressPrefs,
  saveProgressPrefs,
  TRACKERS,
  type Tracker,
} from '../../lib/progress';

/** The `tab` search param; a missing or unknown tab opens the Community Center. */
export const parseProgressSearch = (
  search: Record<string, unknown>,
): { tab: Tracker } => ({
  tab: TRACKERS.find((tracker) => tracker === search['tab']) ?? 'bundles',
});

export const Route = createFileRoute('/{-$locale}/progress')({
  validateSearch: parseProgressSearch,
  component: ProgressRoute,
});

function ProgressRoute() {
  const t = useTranslations('progress');
  return (
    <RequireSignIn title={t('title')}>
      <ProgressPage />
    </RequireSignIn>
  );
}

function ProgressPage() {
  const { tab } = parseProgressSearch(useSearch({ strict: false }));
  const navigate = useLocaleNavigate();
  const t = useTranslations('progress');
  const progress = useProgress();
  const toggle = useToggleProgress();
  const [prefs, setPrefs] = useState<ProgressPrefs>(loadProgressPrefs);
  const updatePrefs = (change: Partial<ProgressPrefs>) => {
    const next = { ...prefs, ...change };
    setPrefs(next);
    saveProgressPrefs(next);
  };
  const tabs: readonly UnderlineTab<Tracker>[] = TRACKERS.map((id) => ({
    id,
    label: t(`tabs.${id}`),
  }));
  const props: TabProps = {
    done: progress.done[tab],
    hideDone: prefs.hideDone,
    onToggle: (itemId, done) => toggle({ tracker: tab, itemId, done }),
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
          {t('title')}
        </h1>
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
          {t('intro')}
        </p>
      </div>
      <UnderlineTabs
        tabs={tabs}
        value={tab}
        onChange={(next) =>
          navigate({
            to: '/{-$locale}/progress',
            search: { tab: next },
            replace: true,
          })
        }
        navLabel={t('sections')}
        selectLabel={t('chooseSection')}
      />
      <div className="max-w-md">
        <Toggle
          label={t('hideDone')}
          description={t('hideDoneHint')}
          checked={prefs.hideDone}
          onChange={(hideDone) => updatePrefs({ hideDone })}
        />
      </div>
      {progress.isPending ? (
        <SkeletonList label={t('loading')} rows={8} />
      ) : progress.isError ? (
        <p className="text-sm text-red-700 dark:text-red-400">
          {t('loadError')}
        </p>
      ) : tab === 'bundles' ? (
        <BundlesPanel
          {...props}
          mode={prefs.bundleMode}
          onModeChange={(bundleMode) => updatePrefs({ bundleMode })}
        />
      ) : tab === 'museum' ? (
        <MuseumPanel {...props} />
      ) : tab === 'cooking' || tab === 'crafting' ? (
        <RecipesPanel {...props} kind={tab} />
      ) : tab === 'monsters' ? (
        <MonstersPanel {...props} />
      ) : (
        <AchievementsPanel {...props} />
      )}
    </div>
  );
}
