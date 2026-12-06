import { ArrowPathIcon } from '@heroicons/react/20/solid';

type PendingLabelProps = {
  pending: boolean;
  /** The button's text when idle. */
  label: string;
  /** What the button says while its action runs ("Salvando…"). */
  pendingLabel: string;
};

/** Button text that turns into a spinner and a progress word while the action runs. */
export const PendingLabel = ({
  pending,
  label,
  pendingLabel,
}: PendingLabelProps) =>
  pending ? (
    <span className="inline-flex items-center gap-x-1.5">
      <ArrowPathIcon
        aria-hidden="true"
        className="size-4 shrink-0 motion-safe:animate-spin"
      />
      {pendingLabel}
    </span>
  ) : (
    label
  );
