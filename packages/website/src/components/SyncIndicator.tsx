import { ArrowPathIcon } from '@heroicons/react/20/solid';
import clsx from 'clsx';
import type { PropsWithChildren } from 'react';
import { useTranslations } from 'use-intl';
import {
  useDelayedFlag,
  useIsSaving,
  useIsSavingProfile,
} from '../hooks/useSaving';

/** Saves faster than this show nothing, so a quick click does not flash the indicator. */
export const SAVING_DELAY_MS = 200;

/**
 * Header status while a save is in flight (the game day, progress, plantings, machines,
 * plans), following the farm planner's SaveStatus. The live region is always mounted so
 * screen readers announce it; phones show only the spinning icon.
 */
export const SyncIndicator = () => {
  const t = useTranslations('nav.sync');
  const saving = useDelayedFlag(useIsSaving(), SAVING_DELAY_MS);
  return (
    <p
      role="status"
      aria-label={t('label')}
      title={saving ? t('saving') : undefined}
      className="inline-flex items-center gap-x-1 text-xs font-medium whitespace-nowrap text-gray-500 dark:text-gray-400"
    >
      {saving && (
        <>
          <ArrowPathIcon
            aria-hidden="true"
            className="size-4 shrink-0 motion-safe:animate-spin"
          />
          <span className="sr-only sm:not-sr-only">{t('saving')}</span>
        </>
      )}
    </p>
  );
};

/**
 * Wraps the page: while the game day saves and its data comes back, the page still shows the
 * previous day, so it is faded and marked busy until the new data arrives.
 */
export const SavingProfileFade = ({ children }: PropsWithChildren) => {
  const busy = useDelayedFlag(useIsSavingProfile(), SAVING_DELAY_MS);
  return (
    <div
      aria-busy={busy || undefined}
      className={clsx(
        'transition-opacity motion-reduce:transition-none',
        busy && 'opacity-60',
      )}
    >
      {children}
    </div>
  );
};
