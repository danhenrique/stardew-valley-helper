import { useMemo } from 'react';
import { useTranslations } from 'use-intl';
import type { ProfileIn } from '../generated/stardew-valley-api/types.gen';
import {
  type Profession,
  professionFlags,
  professionOf,
} from '../lib/profession';
import {
  SegmentedButtons,
  type SegmentedOption,
} from './form/SegmentedButtons';
import { Toggle } from './form/Toggle';

/** The progress that changes the site's answers: profession, Community Center, Key to Town, boat. */
export type ProgressDraft = {
  profession: Profession;
  communityCenterRestored: boolean;
  keyToTown: boolean;
  boatRepaired: boolean;
};

export const progressDraftOf = (profile: ProfileIn): ProgressDraft => ({
  profession: professionOf(profile),
  communityCenterRestored: Boolean(profile.communityCenterRestored),
  keyToTown: Boolean(profile.keyToTown),
  boatRepaired: Boolean(profile.boatRepaired),
});

/** The profile with the draft applied; the profession sets exactly one of its two flags. */
export const applyProgress = (
  profile: ProfileIn,
  draft: ProgressDraft,
): ProfileIn => ({
  ...profile,
  ...professionFlags(draft.profession),
  communityCenterRestored: draft.communityCenterRestored,
  keyToTown: draft.keyToTown,
  boatRepaired: draft.boatRepaired,
});

/** Profession and progress toggles, shared by the day editor and the onboarding. */
export const ProgressFields = ({
  value,
  onChange,
}: {
  value: ProgressDraft;
  onChange: (next: ProgressDraft) => void;
}) => {
  const t = useTranslations('nav.day');
  const professionOptions = useMemo<SegmentedOption<Profession>[]>(
    () => [
      { value: 'none', label: t('professionNone') },
      { value: 'agriculturist', label: t('professionAgriculturist') },
      { value: 'artisan', label: t('professionArtisan') },
    ],
    [t],
  );
  const set = (change: Partial<ProgressDraft>) =>
    onChange({ ...value, ...change });

  return (
    <div className="space-y-6">
      <div>
        <SegmentedButtons
          label={t('profession')}
          options={professionOptions}
          value={value.profession}
          onChange={(profession) => set({ profession })}
        />
        <p className="mt-2 text-sm/6 text-gray-500 dark:text-gray-400">
          {t('professionHint')}
        </p>
      </div>
      <Toggle
        label={t('communityCenter')}
        description={t('communityCenterHint')}
        checked={value.communityCenterRestored}
        onChange={(communityCenterRestored) => set({ communityCenterRestored })}
      />
      <Toggle
        label={t('keyToTown')}
        description={t('keyToTownHint')}
        checked={value.keyToTown}
        onChange={(keyToTown) => set({ keyToTown })}
      />
      <Toggle
        label={t('boat')}
        description={t('boatHint')}
        checked={value.boatRepaired}
        onChange={(boatRepaired) => set({ boatRepaired })}
      />
    </div>
  );
};
