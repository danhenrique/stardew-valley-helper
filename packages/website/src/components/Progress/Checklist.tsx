import { CheckCircleIcon } from '@heroicons/react/24/outline';
import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { countDone } from '../../lib/progress';
import { CARD } from '../styles';
import { CheckRow } from './CheckRow';
import { ProgressBar } from './ProgressBar';

export type ChecklistItem = {
  id: string;
  /** Sprite id; the item id when omitted. */
  iconId?: string;
  name: string;
  detail?: ReactNode;
};

export type ChecklistGroup = {
  id: string;
  title?: string;
  items: ChecklistItem[];
};

/** "12 of 30 · 40%" above a bar, with an accessible name. */
export const ProgressSummary = ({
  title,
  done,
  total,
  caption,
}: {
  title: string;
  done: number;
  total: number;
  caption?: string;
}) => {
  const t = useTranslations('progress');
  const count = { done, total };
  return (
    <ProgressBar
      count={count}
      label={t('summaryLabel', { title, done, total })}
      caption={
        caption ??
        t('summary', {
          done,
          total,
          percent: total === 0 ? 0 : Math.round((done / total) * 100),
        })
      }
    />
  );
};

export const AllDone = () => {
  const t = useTranslations('progress');
  return (
    <p className="flex items-center gap-x-2 text-sm font-medium text-green-700 dark:text-green-400">
      <CheckCircleIcon aria-hidden="true" className="size-5" />
      {t('allDone')}
    </p>
  );
};

/**
 * A tracker as checkable rows, in optional groups, under an overall progress bar. With
 * `hideDone` the checked rows (and groups left empty) are hidden.
 */
export const Checklist = ({
  title,
  groups,
  done,
  hideDone,
  onToggle,
}: {
  title: string;
  groups: ChecklistGroup[];
  done: ReadonlySet<string>;
  hideDone: boolean;
  onToggle: (id: string, checked: boolean) => void;
}) => {
  const allIds = groups.flatMap((group) => group.items.map((item) => item.id));
  const total = countDone(allIds, done);
  const visible = groups
    .map((group) => ({
      ...group,
      items: hideDone
        ? group.items.filter((item) => !done.has(item.id))
        : group.items,
    }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="space-y-6">
      <ProgressSummary title={title} done={total.done} total={total.total} />
      {visible.length === 0 ? (
        <AllDone />
      ) : (
        visible.map((group) => {
          const groupCount = countDone(
            group.items.map((item) => item.id),
            done,
          );
          return (
            <section
              key={group.id}
              aria-label={group.title ?? title}
              className={CARD}
            >
              {group.title && (
                <div className="mb-2 flex items-baseline justify-between gap-x-4">
                  <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                    {group.title}
                  </h2>
                  {!hideDone && (
                    <span className="text-sm text-gray-500 dark:text-gray-400">
                      {groupCount.done} / {groupCount.total}
                    </span>
                  )}
                </div>
              )}
              <ul className="grid grid-cols-1 divide-y divide-gray-100 sm:grid-cols-2 sm:gap-x-8 sm:divide-y-0 lg:grid-cols-3 dark:divide-white/5">
                {group.items.map((item) => (
                  <CheckRow
                    key={item.id}
                    iconId={item.iconId ?? item.id}
                    name={item.name}
                    detail={item.detail}
                    checked={done.has(item.id)}
                    onChange={(checked) => onToggle(item.id, checked)}
                  />
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
};
