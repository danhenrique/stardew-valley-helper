import clsx from 'clsx';
import { type ComponentProps, type ReactNode, useId } from 'react';
import { GameIcon } from '../GameIcon';

// Adapted from Tailwind Plus forms/checkboxes/04-simple-list-with-heading.jsx (green, with the
// game icon and an optional detail line).
export const Checkbox = ({
  id,
  checked,
  onChange,
  describedBy,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  describedBy?: string;
}) => (
  <div className="group grid size-4 grid-cols-1">
    <input
      id={id}
      type="checkbox"
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
      aria-describedby={describedBy}
      className="col-start-1 row-start-1 appearance-none rounded-sm border border-gray-300 bg-white checked:border-green-600 checked:bg-green-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600 dark:border-white/10 dark:bg-white/5 dark:checked:border-green-500 dark:checked:bg-green-500 dark:focus-visible:outline-green-500 forced-colors:appearance-auto"
    />
    <svg
      fill="none"
      viewBox="0 0 14 14"
      aria-hidden="true"
      className="pointer-events-none col-start-1 row-start-1 size-3.5 self-center justify-self-center stroke-white"
    >
      <path
        d="M3 8L6 11L11 3.5"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="opacity-0 group-has-checked:opacity-100"
      />
    </svg>
  </div>
);

/** One checklist row: checkbox on the left, icon, name and an optional detail line. */
export const CheckRow = ({
  iconId,
  name,
  detail,
  fallback,
  checked,
  onChange,
  children,
}: {
  iconId: string;
  /** Icon shown when the id has no sprite (e.g. gold). */
  fallback?: ComponentProps<typeof GameIcon>['fallback'];
  name: string;
  detail?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Extra content under the row (e.g. a disclosure with ingredients). */
  children?: ReactNode;
}) => {
  const id = useId();
  return (
    <li className="relative py-3">
      <div className="flex items-start gap-3">
        <div className="flex h-6 shrink-0 items-center">
          <Checkbox
            id={id}
            checked={checked}
            onChange={onChange}
            describedBy={detail ? `${id}-detail` : undefined}
          />
        </div>
        <GameIcon
          id={iconId}
          label={name}
          size="md"
          decorative
          fallback={fallback}
        />
        <div className="min-w-0 flex-1 text-sm/6">
          <label
            htmlFor={id}
            // The ::after covers the whole row (padding included), so tapping anywhere on it
            // toggles the item, at every width.
            className={clsx(
              'font-medium select-none after:absolute after:inset-0',
              checked
                ? 'text-gray-500 line-through decoration-gray-400 dark:text-gray-400'
                : 'text-gray-900 dark:text-white',
            )}
          >
            {name}
          </label>
          {detail && (
            <p id={`${id}-detail`} className="text-gray-500 dark:text-gray-400">
              {detail}
            </p>
          )}
          {children && <div className="relative z-10">{children}</div>}
        </div>
      </div>
    </li>
  );
};
