import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
} from '@headlessui/react';
import {
  BellAlertIcon,
  CalendarDaysIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline';
import clsx from 'clsx';
import {
  type ComponentType,
  type SVGProps,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useTranslations } from 'use-intl';
import type { ProfileIn } from '../../generated/stardew-valley-api/types.gen';
import { useUpdateProfile } from '../../hooks/useGameData';
import { markOnboardingDone } from '../../lib/onboarding';
import { shortcutModifier } from '../../lib/platform';
import { GameDateFields } from '../form/GameDateFields';
import { Toggle } from '../form/Toggle';
import {
  applyProgress,
  ProgressFields,
  progressDraftOf,
} from '../ProgressFields';

// Adapted from Tailwind Plus overlays/modal-dialogs/05-simple-with-gray-footer.jsx (like Modal),
// with the navigation/progress-bars/03-bullets.jsx progress in the footer.

const STEPS = 3;

const PRIMARY =
  'rounded-md bg-green-600 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-green-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-green-500 dark:shadow-none dark:hover:bg-green-400';
const SECONDARY =
  'rounded-md bg-white px-3 py-2 text-sm font-semibold text-gray-900 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600 dark:bg-white/10 dark:text-white dark:shadow-none dark:inset-ring-white/5 dark:hover:bg-white/20';
const TEXT_BUTTON =
  'rounded-md px-2 py-2 text-sm font-semibold text-gray-600 hover:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600 dark:text-gray-400 dark:hover:text-white';

const Bullets = ({ step }: { step: number }) => {
  const t = useTranslations('onboarding');
  return (
    <nav aria-label={t('progressLabel')} className="flex items-center">
      <p className="text-sm font-medium text-gray-900 dark:text-white">
        {t('step', { current: step + 1, total: STEPS })}
      </p>
      <ol className="ml-4 flex items-center space-x-3">
        {Array.from({ length: STEPS }, (_, index) => (
          <li key={index}>
            <span
              aria-hidden="true"
              className={clsx(
                'block size-2.5 rounded-full',
                index <= step
                  ? 'bg-green-600 dark:bg-green-500'
                  : 'bg-gray-200 dark:bg-white/15',
                index === step && 'ring-4 ring-green-200 dark:ring-green-900',
              )}
            />
          </li>
        ))}
      </ol>
    </nav>
  );
};

const Tip = ({
  icon: Icon,
  children,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  children: string;
}) => (
  <li className="flex gap-x-3">
    <Icon
      aria-hidden="true"
      className="size-6 flex-none text-green-600 dark:text-green-400"
    />
    <span className="text-sm/6 text-gray-700 dark:text-gray-300">
      {children}
    </span>
  </li>
);

/** Three steps for a fresh player: the in-game day, the progress, then the habits that matter. */
export const OnboardingDialog = ({
  open,
  profile,
  onClose,
  onAddPlanting,
  onSignIn,
}: {
  open: boolean;
  profile: ProfileIn;
  onClose: () => void;
  /** Omitted when the player cannot add plantings (guests): the button is then hidden. */
  onAddPlanting?: () => void;
  /** Set for guests: the first step offers to sign in to an existing account. */
  onSignIn?: () => void;
}) => {
  const t = useTranslations('onboarding');
  const tDay = useTranslations('nav.day');
  const updateProfile = useUpdateProfile();
  const [step, setStep] = useState(0);
  const [currentDate, setCurrentDate] = useState(profile.currentDate);
  const [rainToday, setRainToday] = useState(Boolean(profile.rainToday));
  const [progress, setProgress] = useState(() => progressDraftOf(profile));
  const [saveFailed, setSaveFailed] = useState(false);

  const finish = () => {
    markOnboardingDone();
    onClose();
  };
  // The API clears rain when the date changes, so the date and progress are saved first and
  // the rain, when ticked, in a second save on the new date.
  const save = () => {
    setSaveFailed(false);
    const saved = applyProgress(
      { ...profile, currentDate, rainToday: false },
      progress,
    );
    const done = () => setStep(2);
    const failed = () => setSaveFailed(true);
    updateProfile.mutate(saved, {
      onSuccess: () =>
        rainToday
          ? updateProfile.mutate(
              { ...saved, rainToday: true },
              { onSuccess: done, onError: failed },
            )
          : done(),
      onError: failed,
    });
  };

  // A new step replaces the buttons: focus its title so keyboards and screen readers follow.
  const title = useRef<HTMLHeadingElement>(null);
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false;
      return;
    }
    title.current?.focus();
  }, [step]);

  const titles = [t('dayTitle'), t('progressTitle'), t('doneTitle')];

  return (
    // Esc and a tap outside skip, like "Pular": the day can still be set in the bar.
    <Dialog open={open} onClose={finish} className="relative z-30">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-gray-500/75 transition-opacity data-closed:opacity-0 data-enter:duration-300 data-enter:ease-out data-leave:duration-200 data-leave:ease-in dark:bg-gray-900/50"
      />
      <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
        <div className="flex min-h-full items-end justify-center p-4 sm:items-center sm:p-0">
          <DialogPanel
            transition
            className="relative w-full transform overflow-hidden rounded-lg bg-white text-left shadow-xl transition-all data-closed:translate-y-4 data-closed:opacity-0 data-enter:duration-300 data-enter:ease-out data-leave:duration-200 data-leave:ease-in sm:my-8 sm:max-w-lg data-closed:sm:translate-y-0 data-closed:sm:scale-95 dark:bg-gray-800 dark:outline dark:-outline-offset-1 dark:outline-white/10"
          >
            <div className="px-4 pt-5 sm:px-6 sm:pt-6">
              <DialogTitle
                as="h2"
                ref={title}
                tabIndex={-1}
                className="text-base font-semibold text-gray-900 focus:outline-hidden dark:text-white"
              >
                {titles[step]}
              </DialogTitle>
              <div className="mt-4 max-h-[60vh] overflow-y-auto pb-4">
                {step === 0 && (
                  <div className="space-y-6">
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {t('dayText')}
                    </p>
                    {/* Not marked done: a fresh account still gets the onboarding once signed in. */}
                    {onSignIn && (
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {t.rich('haveAccount', {
                          signIn: (chunks) => (
                            <button
                              type="button"
                              onClick={onSignIn}
                              className="rounded-sm font-semibold text-green-700 hover:text-green-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600 dark:text-green-400 dark:hover:text-green-300"
                            >
                              {chunks}
                            </button>
                          ),
                        })}
                      </p>
                    )}
                    <GameDateFields
                      legend={tDay('legend')}
                      value={currentDate}
                      onChange={setCurrentDate}
                    />
                    <Toggle
                      label={t('rainToday')}
                      description={t('rainHint')}
                      checked={rainToday}
                      onChange={setRainToday}
                    />
                  </div>
                )}
                {step === 1 && (
                  <div className="space-y-6">
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {t('progressText')}
                    </p>
                    <ProgressFields value={progress} onChange={setProgress} />
                    {saveFailed && (
                      <p
                        role="alert"
                        className="text-sm text-red-700 dark:text-red-400"
                      >
                        {t('saveError')}
                      </p>
                    )}
                  </div>
                )}
                {step === 2 && (
                  <ul className="space-y-4">
                    <Tip icon={CalendarDaysIcon}>{t('tipDay')}</Tip>
                    <Tip icon={MagnifyingGlassIcon}>
                      {t('tipSearch', { key: shortcutModifier() })}
                    </Tip>
                    <Tip icon={BellAlertIcon}>{t('tipHome')}</Tip>
                  </ul>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 bg-gray-50 px-4 py-3 sm:px-6 dark:bg-gray-700/25">
              <Bullets step={step} />
              <div className="flex flex-wrap justify-end gap-2">
                {step === 0 && (
                  <>
                    <button
                      type="button"
                      onClick={finish}
                      className={TEXT_BUTTON}
                    >
                      {t('skip')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className={PRIMARY}
                    >
                      {t('continue')}
                    </button>
                  </>
                )}
                {step === 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setStep(0)}
                      className={SECONDARY}
                    >
                      {t('back')}
                    </button>
                    <button
                      type="button"
                      onClick={save}
                      disabled={updateProfile.isPending}
                      className={PRIMARY}
                    >
                      {updateProfile.isPending
                        ? t('saving')
                        : t('saveAndContinue')}
                    </button>
                  </>
                )}
                {step === 2 && (
                  <>
                    {onAddPlanting && (
                      <button
                        type="button"
                        onClick={() => {
                          finish();
                          onAddPlanting();
                        }}
                        className={SECONDARY}
                      >
                        {t('addPlanting')}
                      </button>
                    )}
                    <button type="button" onClick={finish} className={PRIMARY}>
                      {t('goToday')}
                    </button>
                  </>
                )}
              </div>
            </div>
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
};
