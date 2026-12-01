import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ProfileIn } from '../../generated/stardew-valley-api/types.gen';
import { renderWithIntl } from '../renderWithIntl';
import { OnboardingDialog } from './OnboardingDialog';

const mutate = vi.fn();
const mocks = vi.hoisted(() => ({ useUpdateProfile: vi.fn() }));
vi.mock('../../hooks/useGameData', () => mocks);

const PROFILE: ProfileIn = {
  currentDate: { year: 1, season: 'spring', day: 1 },
  agriculturist: false,
  artisan: false,
  communityCenterRestored: false,
  keyToTown: false,
  boatRepaired: false,
  rainToday: false,
};

beforeEach(() => {
  mocks.useUpdateProfile.mockReturnValue({ mutate, isPending: false });
});

afterEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

const renderDialog = (locale: 'pt-BR' | 'en' = 'pt-BR') => {
  const onClose = vi.fn();
  const onAddPlanting = vi.fn();
  renderWithIntl(
    <OnboardingDialog
      open
      profile={PROFILE}
      onClose={onClose}
      onAddPlanting={onAddPlanting}
    />,
    { locale },
  );
  return { onClose, onAddPlanting };
};

const dialog = () => screen.getByRole('dialog');
const click = (name: string) =>
  userEvent.click(within(dialog()).getByRole('button', { name }));

/** Sets the day to 13 and moves to the progress step. */
const fillDate = async () => {
  const day = within(dialog()).getByRole('spinbutton', { name: 'Dia' });
  await userEvent.clear(day);
  await userEvent.type(day, '13');
  await click('Continuar');
};

describe('OnboardingDialog', () => {
  it('should show step 1 of 3 with the date fields when it opens', async () => {
    renderDialog();
    expect(
      await screen.findByRole('dialog', {
        name: 'Em que dia você está no jogo?',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Passo 1 de 3')).toBeInTheDocument();
    expect(
      within(dialog()).getByRole('spinbutton', { name: 'Dia' }),
    ).toBeInTheDocument();
  });

  it('should go to the progress step when Continuar is clicked', async () => {
    renderDialog();
    await screen.findByRole('dialog');
    await click('Continuar');
    expect(
      screen.getByRole('heading', { name: 'Seu progresso' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Passo 2 de 3')).toBeInTheDocument();
  });

  it('should go back to the date step when Voltar is clicked', async () => {
    renderDialog();
    await screen.findByRole('dialog');
    await fillDate();
    await click('Voltar');
    expect(
      within(dialog()).getByRole('spinbutton', { name: 'Dia' }),
    ).toHaveValue(13);
  });

  it('should save the date and progress and show the tips when Salvar e continuar is clicked', async () => {
    mutate.mockImplementation((_profile, options) => options.onSuccess());
    renderDialog();
    await screen.findByRole('dialog');
    await userEvent.click(
      within(dialog()).getByRole('checkbox', { name: 'Está chovendo hoje?' }),
    );
    await fillDate();
    await click('Artesão');
    await click('Salvar e continuar');
    // The API clears rain when the date changes, so rain goes in a second save on the new date.
    const saved = {
      ...PROFILE,
      currentDate: { year: 1, season: 'spring', day: 13 },
      rainToday: false,
      artisan: true,
    };
    expect(mutate).toHaveBeenNthCalledWith(1, saved, expect.any(Object));
    expect(mutate).toHaveBeenNthCalledWith(
      2,
      { ...saved, rainToday: true },
      expect.any(Object),
    );
    expect(mutate).toHaveBeenCalledTimes(2);
    expect(
      screen.getByRole('heading', { name: 'Tudo pronto!' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Passo 3 de 3')).toBeInTheDocument();
  });

  it('should save once when it does not rain', async () => {
    mutate.mockImplementation((_profile, options) => options.onSuccess());
    renderDialog();
    await screen.findByRole('dialog');
    await fillDate();
    await click('Salvar e continuar');
    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutate.mock.calls[0][0]).toMatchObject({ rainToday: false });
  });

  it('should move focus to the new step title when the step changes', async () => {
    renderDialog();
    await screen.findByRole('dialog');
    await click('Continuar');
    expect(
      screen.getByRole('heading', { name: 'Seu progresso' }),
    ).toHaveFocus();
  });

  it('should keep the draft and show the error when saving fails', async () => {
    mutate.mockImplementation((_profile, options) => options.onError());
    renderDialog();
    await screen.findByRole('dialog');
    await fillDate();
    await click('Agricultor');
    await click('Salvar e continuar');
    expect(
      screen.getByText('Não foi possível salvar. Tente de novo.'),
    ).toBeInTheDocument();
    expect(
      within(dialog()).getByRole('button', { name: 'Agricultor' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('should mark the onboarding done and close when Pular is clicked', async () => {
    const { onClose } = renderDialog();
    await screen.findByRole('dialog');
    await click('Pular');
    expect(localStorage.getItem('stardew.onboardingDone')).toBe('1');
    expect(onClose).toHaveBeenCalledOnce();
    expect(mutate).not.toHaveBeenCalled();
  });

  it('should call onAddPlanting and close when Adicionar primeiro plantio is clicked', async () => {
    mutate.mockImplementation((_profile, options) => options.onSuccess());
    const { onClose, onAddPlanting } = renderDialog();
    await screen.findByRole('dialog');
    await fillDate();
    await click('Salvar e continuar');
    await click('Adicionar primeiro plantio');
    expect(onAddPlanting).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
    expect(localStorage.getItem('stardew.onboardingDone')).toBe('1');
  });

  it('should not offer a first planting when the page gives no way to add one', async () => {
    mutate.mockImplementation((_profile, options) => options.onSuccess());
    renderWithIntl(
      <OnboardingDialog open profile={PROFILE} onClose={vi.fn()} />,
    );
    await screen.findByRole('dialog');
    await fillDate();
    await click('Salvar e continuar');
    expect(
      within(dialog()).queryByRole('button', {
        name: 'Adicionar primeiro plantio',
      }),
    ).not.toBeInTheDocument();
  });

  it('should mark done when Ir para o Hoje is clicked', async () => {
    mutate.mockImplementation((_profile, options) => options.onSuccess());
    const { onClose } = renderDialog();
    await screen.findByRole('dialog');
    await fillDate();
    await click('Salvar e continuar');
    await click('Ir para o Hoje');
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(localStorage.getItem('stardew.onboardingDone')).toBe('1');
  });

  it('should not offer to sign in when onSignIn is not given', async () => {
    renderDialog();
    await screen.findByRole('dialog');
    expect(screen.queryByText(/Já tem uma conta\?/)).not.toBeInTheDocument();
    expect(
      within(dialog()).queryByRole('button', { name: 'Entrar' }),
    ).not.toBeInTheDocument();
  });

  it('should sign in without marking done when Entrar is clicked', async () => {
    const onClose = vi.fn();
    const onSignIn = vi.fn();
    renderWithIntl(
      <OnboardingDialog
        open
        profile={PROFILE}
        onClose={onClose}
        onSignIn={onSignIn}
      />,
    );
    await screen.findByRole('dialog');
    expect(screen.getByText(/Já tem uma conta\?/)).toBeInTheDocument();
    await click('Entrar');
    expect(onSignIn).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
    expect(localStorage.getItem('stardew.onboardingDone')).toBeNull();
  });

  it('should offer to sign in only on the first step', async () => {
    renderWithIntl(
      <OnboardingDialog
        open
        profile={PROFILE}
        onClose={vi.fn()}
        onSignIn={vi.fn()}
      />,
    );
    await screen.findByRole('dialog');
    await click('Continuar');
    expect(
      within(dialog()).queryByRole('button', { name: 'Entrar' }),
    ).not.toBeInTheDocument();
  });

  it('should offer to sign in in English when the locale is en', async () => {
    renderWithIntl(
      <OnboardingDialog
        open
        profile={PROFILE}
        onClose={vi.fn()}
        onSignIn={vi.fn()}
      />,
      { locale: 'en' },
    );
    await screen.findByRole('dialog');
    expect(screen.getByText(/Already have an account\?/)).toBeInTheDocument();
    expect(
      within(dialog()).getByRole('button', { name: 'Sign in' }),
    ).toBeInTheDocument();
  });

  it('should show the English texts when the locale is en', async () => {
    renderDialog('en');
    expect(
      await screen.findByRole('dialog', {
        name: 'Which day are you on in the game?',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument();
    expect(
      within(dialog()).getByRole('button', { name: 'Skip' }),
    ).toBeInTheDocument();
  });
});
