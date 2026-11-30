import {
  CheckBadgeIcon,
  InformationCircleIcon,
} from '@heroicons/react/20/solid';
import { BanknotesIcon } from '@heroicons/react/24/outline';
import clsx from 'clsx';
import { useLocale, useTranslations } from 'use-intl';
import type {
  BundleOut,
  BundleRequirementOut,
} from '../../generated/stardew-valley-api/types.gen';
import { useGameNames } from '../../hooks/useGameNames';
import { localizedName } from '../../lib/i18n';
import type { Locale } from '../../lib/locale';
import {
  type BundleMode,
  bundleSlotId,
  bundleStatus,
  bundlesCount,
  bundlesOfMode,
  groupByRoom,
  isGoldSlot,
  percent,
} from '../../lib/progress';
import { SegmentedButtons } from '../form/SegmentedButtons';
import { CARD } from '../styles';
import { useLabels } from '../useLabels';
import { AllDone, ProgressSummary } from './Checklist';
import { CheckRow } from './CheckRow';
import { ProgressBar } from './ProgressBar';

const SlotDetail = ({ requirement }: { requirement: BundleRequirementOut }) => {
  const t = useTranslations('progress.bundles');
  const labels = useLabels();
  const parts = [
    ...(requirement.qty && requirement.qty > 1
      ? [t('qty', { qty: requirement.qty })]
      : []),
    ...(requirement.seasons ?? []).map((season) => labels.season(season)),
    ...(requirement.rainOnly ? [t('rainOnly')] : []),
  ];
  return parts.length > 0 ? <>{parts.join(' · ')}</> : null;
};

const BundleCard = ({
  bundle,
  done,
  hideDone,
  onToggle,
}: {
  bundle: BundleOut;
  done: ReadonlySet<string>;
  hideDone: boolean;
  onToggle: (id: string, checked: boolean) => void;
}) => {
  const locale = useLocale() as Locale;
  const t = useTranslations('progress.bundles');
  const labels = useLabels();
  const { nameOf } = useGameNames();
  const status = bundleStatus(bundle, done);
  const name = localizedName(bundle.name, locale) || bundle.id;
  const slots = (bundle.requirements ?? []).filter(
    (r) => !hideDone || !done.has(bundleSlotId(bundle.id, r.index)),
  );
  return (
    <li className={clsx(CARD, 'flex flex-col')}>
      <div className="flex items-start justify-between gap-x-3">
        <div>
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
            {name}
          </h3>
          {bundle.minQuality && (
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {t('minQuality', { quality: labels.quality(bundle.minQuality) })}
            </p>
          )}
        </div>
        {status.complete ? (
          <span className="inline-flex shrink-0 items-center gap-x-1 rounded-md bg-green-100 px-2 py-1 text-xs font-medium text-green-700 dark:bg-green-400/10 dark:text-green-400">
            <CheckBadgeIcon aria-hidden="true" className="size-4" />
            {t('complete')}
          </span>
        ) : (
          <span className="shrink-0 rounded-md bg-gray-100 px-2 py-1 text-xs font-medium text-gray-600 dark:bg-gray-400/10 dark:text-gray-400">
            {t('slots', {
              checked: status.checked,
              required: status.required,
            })}
          </span>
        )}
      </div>
      <div className="mt-3">
        <ProgressBar
          size="sm"
          count={{
            done: Math.min(status.checked, status.required),
            total: status.required,
          }}
          label={t('slots', {
            checked: status.checked,
            required: status.required,
          })}
        />
      </div>
      <ul className="mt-2 divide-y divide-gray-100 dark:divide-white/5">
        {slots.map((requirement) => {
          const id = bundleSlotId(bundle.id, requirement.index);
          const gold = isGoldSlot(requirement);
          return (
            <CheckRow
              key={id}
              iconId={gold ? '' : (requirement.item ?? '')}
              fallback={gold ? BanknotesIcon : undefined}
              name={
                gold
                  ? t('gold', {
                      amount: new Intl.NumberFormat(locale).format(
                        requirement.gold ?? 0,
                      ),
                    })
                  : nameOf(requirement.item ?? '')
              }
              detail={<SlotDetail requirement={requirement} />}
              checked={done.has(id)}
              onChange={(checked) => onToggle(id, checked)}
            />
          );
        })}
      </ul>
    </li>
  );
};

/** Community Center bundles by room, standard or remixed, with slot checkboxes. */
export const BundlesTab = ({
  bundles,
  done,
  mode,
  hideDone,
  onModeChange,
  onToggle,
}: {
  bundles: BundleOut[];
  done: ReadonlySet<string>;
  mode: BundleMode;
  hideDone: boolean;
  onModeChange: (mode: BundleMode) => void;
  onToggle: (id: string, checked: boolean) => void;
}) => {
  const locale = useLocale() as Locale;
  const t = useTranslations('progress');
  const tb = useTranslations('progress.bundles');
  const ofMode = bundlesOfMode(bundles, mode);
  const total = bundlesCount(ofMode, done);
  const rooms = groupByRoom(
    hideDone
      ? ofMode.filter((bundle) => !bundleStatus(bundle, done).complete)
      : ofMode,
  );

  return (
    <div className="space-y-6">
      <div className="max-w-sm">
        <SegmentedButtons<BundleMode>
          label={tb('mode')}
          value={mode}
          options={[
            { value: 'standard', label: tb('standard') },
            { value: 'remixed', label: tb('remixed') },
          ]}
          onChange={onModeChange}
        />
      </div>
      {mode === 'remixed' && (
        <p className="flex gap-x-2 text-sm text-gray-500 dark:text-gray-400">
          <InformationCircleIcon
            aria-hidden="true"
            className="size-5 shrink-0 text-gray-400"
          />
          {tb('remixedHint')}
        </p>
      )}
      <ProgressSummary
        title={t('tabs.bundles')}
        done={total.done}
        total={total.total}
        caption={tb('summary', { ...total, percent: percent(total) })}
      />
      {rooms.length === 0 ? (
        <AllDone />
      ) : (
        rooms.map((room) => {
          const roomTitle = localizedName(room.name, locale) || room.id;
          const roomCount = bundlesCount(
            ofMode.filter((b) => b.roomId === room.id),
            done,
          );
          return (
            <section key={room.id} aria-label={roomTitle} className="space-y-3">
              <div className="flex items-baseline justify-between gap-x-4">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                  {roomTitle}
                </h2>
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  {roomCount.done} / {roomCount.total}
                </span>
              </div>
              <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {room.bundles.map((bundle) => (
                  <BundleCard
                    key={bundle.id}
                    bundle={bundle}
                    done={done}
                    hideDone={hideDone}
                    onToggle={onToggle}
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
