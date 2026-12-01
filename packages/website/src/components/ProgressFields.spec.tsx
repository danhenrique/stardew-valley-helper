import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ProfileIn } from '../generated/stardew-valley-api/types.gen';
import {
  applyProgress,
  type ProgressDraft,
  ProgressFields,
  progressDraftOf,
} from './ProgressFields';
import { renderWithIntl } from './renderWithIntl';

const PROFILE: ProfileIn = {
  currentDate: { year: 1, season: 'summer', day: 4 },
  agriculturist: false,
  artisan: true,
  communityCenterRestored: false,
  keyToTown: true,
  boatRepaired: false,
  rainToday: true,
};

describe('ProgressFields', () => {
  it('should show the profession and the three progress toggles when rendered', () => {
    renderWithIntl(
      <ProgressFields value={progressDraftOf(PROFILE)} onChange={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: 'Artesão' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(
      screen.getByRole('checkbox', { name: 'Centro Comunitário restaurado' }),
    ).not.toBeChecked();
    expect(
      screen.getByRole('checkbox', { name: 'Chave da Cidade' }),
    ).toBeChecked();
    expect(
      screen.getByRole('checkbox', {
        name: 'Barco para a Ilha Gengibre consertado',
      }),
    ).not.toBeChecked();
  });

  it('should report the whole draft when one control changes', async () => {
    const onChange = vi.fn();
    renderWithIntl(
      <ProgressFields value={progressDraftOf(PROFILE)} onChange={onChange} />,
    );
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Centro Comunitário restaurado' }),
    );
    expect(onChange).toHaveBeenLastCalledWith<[ProgressDraft]>({
      profession: 'artisan',
      communityCenterRestored: true,
      keyToTown: true,
      boatRepaired: false,
    });
    await userEvent.click(screen.getByRole('button', { name: 'Agricultor' }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ profession: 'agriculturist' }),
    );
  });

  it('should set exactly one profession flag when applying a draft', () => {
    const next = applyProgress(PROFILE, {
      profession: 'agriculturist',
      communityCenterRestored: true,
      keyToTown: false,
      boatRepaired: true,
    });
    expect(next).toEqual({
      ...PROFILE,
      agriculturist: true,
      artisan: false,
      communityCenterRestored: true,
      keyToTown: false,
      boatRepaired: true,
    });
  });
});
