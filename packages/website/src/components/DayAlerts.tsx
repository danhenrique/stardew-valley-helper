import {
  ExclamationTriangleIcon,
  SparklesIcon,
} from '@heroicons/react/20/solid';
import clsx from 'clsx';
import { CloudRain } from 'lucide-react';
import {
  type ComponentType,
  type ReactNode,
  type SVGProps,
  useState,
} from 'react';
import { useLocale, useTranslations } from 'use-intl';
import type { Season } from '../generated/stardew-valley-api/types.gen';
import type { DayAlert } from '../lib/dayAlerts';
import { localizedName } from '../lib/i18n';
import { LocaleLink } from './LocaleLink';
import { RainFishModal } from './RainFishModal';
import { useLabels } from './useLabels';

// Adapted from Tailwind Plus application-ui-v4/react/feedback/alerts/04-with-link-on-right.jsx:
// sky for rain (as before), amber for festivals, yellow for the end of the season.
type Tone = 'sky' | 'amber' | 'yellow';

const TONES: Record<
  Tone,
  { box: string; icon: string; text: string; action: string }
> = {
  sky: {
    box: 'bg-sky-50 dark:bg-sky-500/10 dark:outline dark:outline-sky-500/20',
    icon: 'text-sky-500',
    text: 'text-sky-800 dark:text-sky-200',
    action:
      'text-sky-700 hover:text-sky-600 dark:text-sky-300 dark:hover:text-sky-200',
  },
  amber: {
    box: 'bg-amber-50 dark:bg-amber-500/10 dark:outline dark:outline-amber-500/20',
    icon: 'text-amber-500',
    text: 'text-amber-800 dark:text-amber-200',
    action:
      'text-amber-700 hover:text-amber-600 dark:text-amber-300 dark:hover:text-amber-200',
  },
  yellow: {
    box: 'bg-yellow-50 dark:bg-yellow-500/10 dark:outline dark:outline-yellow-500/15',
    icon: 'text-yellow-400',
    text: 'text-yellow-800 dark:text-yellow-200',
    action:
      'text-yellow-700 hover:text-yellow-600 dark:text-yellow-300 dark:hover:text-yellow-200',
  },
};

const ACTION = 'font-medium whitespace-nowrap';

const Alert = ({
  tone,
  icon: Icon,
  children,
  action,
}: {
  tone: Tone;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  children: ReactNode;
  action: (className: string) => ReactNode;
}) => {
  const style = TONES[tone];
  return (
    <div className={clsx('rounded-md p-4', style.box)}>
      <div className="flex">
        <div className="shrink-0">
          <Icon aria-hidden="true" className={clsx('size-5', style.icon)} />
        </div>
        <div className="ml-3 flex-1 md:flex md:justify-between">
          <div className={clsx('text-sm font-medium', style.text)}>
            {children}
          </div>
          <p className="mt-3 text-sm md:mt-0 md:ml-6">
            {action(clsx(ACTION, style.action))}
          </p>
        </div>
      </div>
    </div>
  );
};

const Arrow = () => <span aria-hidden="true"> &rarr;</span>;

/** Rain, festivals and the end of the season, at the top of the home. */
export const DayAlerts = ({
  alerts,
  season,
}: {
  alerts: DayAlert[];
  season: Season;
}) => {
  const t = useTranslations('today');
  const locale = useLocale();
  const labels = useLabels();
  const [rainFishOpen, setRainFishOpen] = useState(false);
  if (alerts.length === 0) return null;

  return (
    <section aria-label={t('alerts.label')} className="space-y-3">
      {alerts.map((alert) => {
        if (alert.kind === 'rain') {
          return (
            <Alert
              key="rain"
              tone="sky"
              icon={CloudRain}
              action={(className) => (
                <button
                  type="button"
                  onClick={() => setRainFishOpen(true)}
                  className={className}
                >
                  {t('seeRainFish')}
                  <Arrow />
                </button>
              )}
            >
              <p>{t('rainAlert')}</p>
            </Alert>
          );
        }
        if (alert.kind === 'festival') {
          const festival = localizedName(alert.event.name, locale);
          return (
            <Alert
              key={alert.event.id}
              tone="amber"
              icon={SparklesIcon}
              action={(className) => (
                <LocaleLink
                  to="/{-$locale}/events/$id"
                  params={{ id: alert.event.id }}
                  className={className}
                >
                  {t('alerts.seeEvent')}
                  <Arrow />
                </LocaleLink>
              )}
            >
              <p>
                {alert.event.shopsClosed
                  ? t('alerts.festivalShopsClosed', { festival })
                  : t('alerts.festival', { festival })}
              </p>
            </Alert>
          );
        }
        const seasonName = labels.season(alert.season);
        return (
          <Alert
            key="seasonEnd"
            tone="yellow"
            icon={ExclamationTriangleIcon}
            action={(className) => (
              <LocaleLink
                to="/{-$locale}/farming"
                search={{ tab: 'plantings' }}
                className={className}
              >
                {t('alerts.seePlantings')}
                <Arrow />
              </LocaleLink>
            )}
          >
            <p>
              {alert.daysLeft === 0
                ? t('alerts.seasonLastDay', { season: seasonName })
                : t('alerts.seasonEndIn', {
                    days: alert.daysLeft,
                    season: seasonName,
                  })}
            </p>
            {alert.lost > 0 && (
              <p className="mt-1 font-normal">
                {t('alerts.plantingsLost', { count: alert.lost })}
              </p>
            )}
          </Alert>
        );
      })}
      {alerts.some((alert) => alert.kind === 'rain') && (
        <RainFishModal
          open={rainFishOpen}
          onClose={() => setRainFishOpen(false)}
          season={season}
        />
      )}
    </section>
  );
};
