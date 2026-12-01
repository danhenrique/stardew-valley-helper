import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setTestSession, testSession } from '../hooks/testSession.spec-helpers';
import { renderWithIntl } from './renderWithIntl';
import { RequireSignIn, SignInPrompt } from './SignInPrompt';

describe('SignInPrompt', () => {
  it('should invite to sign in and start the sign-in when Entrar is clicked', async () => {
    renderWithIntl(<SignInPrompt />);
    expect(
      screen.getByRole('heading', {
        name: 'Entre para salvar seus plantios e progresso',
      }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(testSession.signIn).toHaveBeenCalledOnce();
  });

  it('should use the English texts when the locale is en', () => {
    renderWithIntl(<SignInPrompt />, { locale: 'en' });
    expect(
      screen.getByRole('heading', {
        name: 'Sign in to save your plantings and progress',
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  });
});

describe('RequireSignIn', () => {
  const Page = vi.fn(() => <p>página da conta</p>);

  afterEach(() => Page.mockClear());

  it('should show the page when the player is signed in', () => {
    renderWithIntl(
      <RequireSignIn title="Progresso">
        <Page />
      </RequireSignIn>,
    );
    expect(screen.getByText('página da conta')).toBeInTheDocument();
  });

  it('should show the title and the invitation without rendering the page when the player is a guest', () => {
    setTestSession('guest');
    renderWithIntl(
      <RequireSignIn title="Progresso">
        <Page />
      </RequireSignIn>,
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Progresso' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument();
    expect(Page).not.toHaveBeenCalled();
  });
});
