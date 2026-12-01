import clsx from 'clsx';
import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import type { CalendarMarker } from '../lib/calendarMarkers';
import { hasIcon } from '../lib/icons';
import { GameIcon } from './GameIcon';
import { useLabels } from './useLabels';

// Adapted from Tailwind Plus data-display/calendars/02-month-view.jsx (one day cell).

const MarkerContent = ({
  marker,
  compact,
}: {
  marker: CalendarMarker;
  compact: boolean;
}) => {
  const labels = useLabels();
  const t = useTranslations('calendar');
  const label = labels.text(marker.label);
  const sprite = marker.iconId && hasIcon(marker.iconId);
  return (
    <>
      {sprite ? (
        <GameIcon id={marker.iconId as string} label={label} size="sm" />
      ) : (
        marker.Icon && (
          <marker.Icon aria-hidden="true" className="size-3 shrink-0" />
        )
      )}
      {/* On a phone a compact marker with no icon still shows up, as a dot in its color. */}
      {compact && !sprite && !marker.Icon && (
        <span
          aria-hidden="true"
          className="size-1.5 shrink-0 rounded-full bg-current sm:hidden"
        />
      )}
      <span className="sr-only">
        {t('markerKind', { kind: labels.text(marker.kindLabel) })}
      </span>
      <span className={compact ? 'max-sm:sr-only sm:truncate' : 'truncate'}>
        {label}
      </span>
    </>
  );
};

/** A calendar day: its header (day number or date label) and every marker of the day. */
export const CalendarDayCell = ({
  header,
  isToday,
  markers,
  testId,
  renderMarker,
  compact = false,
  selected = false,
  className,
}: {
  header: ReactNode;
  isToday: boolean;
  markers: readonly CalendarMarker[];
  testId?: string;
  /** Wraps a marker's content, e.g. in a link or a button; plain text by default. */
  renderMarker?: (marker: CalendarMarker, content: ReactNode) => ReactNode;
  /** In a 7-column grid: below `sm` the markers show only their icon (label kept for screen readers). */
  compact?: boolean;
  /** The day whose details are open below the calendar. */
  selected?: boolean;
  className?: string;
}) => (
  <div
    data-testid={testId}
    data-is-today={isToday ? '' : undefined}
    className={clsx(
      'group relative min-h-20 px-2 py-2',
      selected
        ? 'bg-green-50 dark:bg-green-500/10'
        : 'bg-white dark:bg-gray-900',
      className,
    )}
  >
    {header}
    {markers.length > 0 && (
      <ol
        className={clsx(
          'mt-1 space-y-0.5',
          compact &&
            'max-sm:flex max-sm:flex-wrap max-sm:gap-0.5 max-sm:space-y-0',
        )}
      >
        {markers.map((marker) => {
          const content = <MarkerContent marker={marker} compact={compact} />;
          return (
            <li
              key={marker.key}
              className={clsx(
                'flex items-center gap-1 rounded-sm px-1 font-medium',
                compact && 'max-sm:px-0',
                marker.color,
              )}
            >
              {renderMarker ? renderMarker(marker, content) : content}
            </li>
          );
        })}
      </ol>
    )}
  </div>
);
