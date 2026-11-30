import clsx from 'clsx';
import { type Count, percent } from '../../lib/progress';

// Adapted from Tailwind Plus navigation/progress-bars/08-progress-bar.jsx (green, with a real
// progressbar role instead of an aria-hidden decoration).
export const ProgressBar = ({
  count,
  label,
  caption,
  size = 'md',
}: {
  count: Count;
  /** Accessible name of the bar. */
  label: string;
  /** Visible text above the bar, e.g. "12 of 30 · 40%". */
  caption?: string;
  size?: 'sm' | 'md';
}) => {
  const value = percent(count);
  return (
    <div>
      {caption && (
        <p className="text-sm font-medium text-gray-900 dark:text-white">
          {caption}
        </p>
      )}
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={count.total}
        aria-valuenow={count.done}
        className={clsx(
          'overflow-hidden rounded-full bg-gray-200 dark:bg-white/10',
          caption && 'mt-2',
        )}
      >
        <div
          style={{ width: `${value}%` }}
          className={clsx(
            'rounded-full bg-green-600 transition-[width] dark:bg-green-500',
            size === 'sm' ? 'h-1.5' : 'h-2',
          )}
        />
      </div>
    </div>
  );
};
