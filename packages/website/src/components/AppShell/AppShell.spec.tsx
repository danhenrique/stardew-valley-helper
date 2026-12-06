import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { localeFromPathname } from '../../lib/locale';
import { IntlTestProvider } from '../renderWithIntl';
import { AppShell } from '.';

const renderShell = async (
  onSignOut = vi.fn(),
  initialPath = '/',
  search?: ReactNode,
) => {
  const rootRoute = createRootRoute({
    component: () => (
      <IntlTestProvider locale={localeFromPathname(initialPath)}>
        <AppShell
          userName="Jogador"
          onSignOut={onSignOut}
          dayNav={<p>controle do dia</p>}
          status={<p>status do salvamento</p>}
          search={search}
        >
          <Outlet />
        </AppShell>
      </IntlTestProvider>
    ),
  });
  const routes = [
    '/',
    '/{-$locale}/seeds',
    '/{-$locale}/farming',
    '/{-$locale}/farm',
    '/{-$locale}/progress',
    '/{-$locale}/calendar',
    '/{-$locale}/fish',
    '/{-$locale}/villagers',
    '/{-$locale}/shops',
  ].map((path) =>
    createRoute({
      getParentRoute: () => rootRoute,
      path,
      component: () => <p>page {path.replace('/{-$locale}', '')}</p>,
    }),
  );
  const router = createRouter({
    routeTree: rootRoute.addChildren(routes),
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  });
  render(<RouterProvider router={router} />);
  await screen.findByText(
    `page ${initialPath.split('?')[0].replace(/^\/en(?=\/)/, '')}`,
  );
  return onSignOut;
};

const openGroup = async (name: string) => {
  await userEvent.click(screen.getByRole('button', { name }));
};

describe('AppShell', () => {
  it('should show Today and the two group buttons in the bar when rendered', async () => {
    await renderShell();
    expect(screen.getByRole('link', { name: 'Hoje' })).toHaveAttribute(
      'href',
      '/',
    );
    expect(
      screen.getByRole('button', { name: 'Minha fazenda' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guia' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Sementes' })).toBeNull();
  });

  it('should list the group links with descriptions when a group opens', async () => {
    await renderShell();
    await openGroup('Guia');
    const panel = await screen.findByTestId('nav-group-guide');
    expect(
      within(panel)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Calendário', 'Sementes', 'Peixes', 'Moradores', 'Lojas']);
    expect(
      within(panel).getByText('Qual semente dá mais lucro'),
    ).toBeInTheDocument();
    expect(
      within(panel).getByRole('link', { name: 'Sementes' }),
    ).toHaveAttribute('href', '/seeds');
  });

  it('should list the My farm links when that group opens', async () => {
    await renderShell();
    await openGroup('Minha fazenda');
    const panel = await screen.findByTestId('nav-group-myFarm');
    expect(
      within(panel)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual(['/farming', '/farm', '/progress']);
    expect(
      within(panel).getByRole('link', { name: 'Plantios e máquinas' }),
    ).toBeInTheDocument();
  });

  it('should align the last group panel to the right when it opens', async () => {
    await renderShell();
    await openGroup('Minha fazenda');
    expect(await screen.findByTestId('nav-group-myFarm')).toHaveClass('left-0');
    await openGroup('Guia');
    expect(await screen.findByTestId('nav-group-guide')).toHaveClass('right-0');
  });

  it('should close the group when a link is chosen', async () => {
    await renderShell();
    await openGroup('Guia');
    await userEvent.click(
      within(await screen.findByTestId('nav-group-guide')).getByRole('link', {
        name: 'Sementes',
      }),
    );
    expect(await screen.findByText('page /seeds')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByTestId('nav-group-guide')).toBeNull(),
    );
  });

  it('should mark the group and the link when the current page is inside it', async () => {
    await renderShell(vi.fn(), '/seeds');
    const guide = screen.getByRole('button', { name: 'Guia' });
    expect(guide).toHaveClass('border-green-600');
    expect(
      screen.getByRole('button', { name: 'Minha fazenda' }),
    ).not.toHaveClass('border-green-600');
    await openGroup('Guia');
    expect(
      within(await screen.findByTestId('nav-group-guide')).getByRole('link', {
        name: 'Sementes',
      }),
    ).toHaveAttribute('aria-current', 'page');
  });

  it('should keep the open tab in the link when the current page is inside a group', async () => {
    await renderShell(vi.fn(), '/farming?tab=machines');
    await openGroup('Minha fazenda');
    const panel = await screen.findByTestId('nav-group-myFarm');
    const farming = within(panel).getByRole('link', {
      name: 'Plantios e máquinas',
    });
    expect(farming).toHaveAttribute('href', '/farming?tab=machines');
    expect(farming).toHaveAttribute('aria-current', 'page');
  });

  it('should mark the current page when route matches', async () => {
    await renderShell();
    expect(screen.getByRole('link', { name: 'Hoje' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('should render the search slot when given', async () => {
    await renderShell(vi.fn(), '/', <button type="button">buscar-slot</button>);
    expect(
      screen.getByRole('button', { name: 'buscar-slot' }),
    ).toBeInTheDocument();
  });

  it('should list the groups with headings when the mobile panel opens', async () => {
    await renderShell();
    await userEvent.click(
      screen.getByRole('button', { name: 'Abrir menu principal' }),
    );
    const panel = await screen.findByTestId('nav-mobile');
    expect(within(panel).getByText('Minha fazenda')).toBeInTheDocument();
    expect(within(panel).getByText('Guia')).toBeInTheDocument();
    expect(
      within(panel)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual([
      'Hoje',
      'Plantios e máquinas',
      'Planejador da fazenda',
      'Progresso',
      'Calendário',
      'Sementes',
      'Peixes',
      'Moradores',
      'Lojas',
    ]);
  });

  it('should use a smaller top padding on phones when rendered', async () => {
    await renderShell();
    expect(screen.getByRole('main')).toHaveClass('py-6', 'sm:py-10');
  });

  it('should show the data license notice when rendered', async () => {
    await renderShell();
    expect(screen.getByText(/ConcernedApe LLC/)).toBeInTheDocument();
    expect(
      screen.getByText(/Site de fã, sem fins comerciais/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Imagens usadas sem fins comerciais/),
    ).toBeInTheDocument();
  });

  it('should show the day control once, in the strip under the bar', async () => {
    await renderShell();
    expect(screen.getAllByText('controle do dia')).toHaveLength(1);
  });

  it('should show the save status beside the day control', async () => {
    await renderShell();
    const status = screen.getByText('status do salvamento');
    const row = screen.getByText('controle do dia').parentElement;
    expect(row?.contains(status)).toBe(true);
  });

  it('should show the theme toggle when rendered', async () => {
    await renderShell();
    expect(
      screen.getAllByRole('button', { name: /^Tema automático/ }).length,
    ).toBeGreaterThan(0);
  });

  it('should call sign out when user picks Sair in the user menu', async () => {
    const onSignOut = await renderShell();
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Abrir menu do usuário' })[0],
    );
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Sair' }),
    );
    expect(onSignOut).toHaveBeenCalledOnce();
  });
});

describe('AppShell mobile panel', () => {
  it('should close the mobile panel when the page changes from outside it', async () => {
    await renderShell(
      vi.fn(),
      '/',
      <Link to="/{-$locale}/seeds">ir para sementes</Link>,
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Abrir menu principal' }),
    );
    expect(await screen.findByTestId('nav-mobile')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('link', { name: 'ir para sementes' }),
    );
    expect(await screen.findByText('page /seeds')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByTestId('nav-mobile')).toBeNull());
  });
});

describe('AppShell for guests', () => {
  it('should show Entrar instead of the user menu when nobody signed in', async () => {
    const onSignIn = vi.fn();
    const rootRoute = createRootRoute({
      component: () => (
        <IntlTestProvider>
          <AppShell onSignOut={vi.fn()} onSignIn={onSignIn}>
            <Outlet />
          </AppShell>
        </IntlTestProvider>
      ),
    });
    const index = createRoute({
      getParentRoute: () => rootRoute,
      path: '/',
      component: () => <p>page /</p>,
    });
    render(
      <RouterProvider
        router={createRouter({
          routeTree: rootRoute.addChildren([index]),
          history: createMemoryHistory({ initialEntries: ['/'] }),
        })}
      />,
    );
    await screen.findByText('page /');
    expect(
      screen.queryByRole('button', { name: 'Abrir menu do usuário' }),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Entrar' })[0]);
    expect(onSignIn).toHaveBeenCalledOnce();
  });
});

describe('AppShell under the en locale', () => {
  it('should keep the en prefix in the links and mark the current page', async () => {
    await renderShell(vi.fn(), '/en/farming?tab=machines');
    expect(screen.getByRole('link', { name: 'Today' })).toHaveAttribute(
      'href',
      '/en',
    );
    await userEvent.click(screen.getByRole('button', { name: 'My farm' }));
    const farming = within(
      await screen.findByTestId('nav-group-myFarm'),
    ).getByRole('link', { name: 'Crops & machines' });
    expect(farming).toHaveAttribute('href', '/en/farming?tab=machines');
    expect(farming).toHaveAttribute('aria-current', 'page');
  });
});

describe('AppShell in English', () => {
  it('should show the navigation, the user menu and the notice in English', async () => {
    await renderShell(vi.fn(), '/en/farming');
    expect(screen.getByRole('button', { name: 'My farm' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Guide' }));
    expect(
      within(await screen.findByTestId('nav-group-guide')).getByRole('link', {
        name: 'Seeds',
      }),
    ).toHaveAttribute('href', '/en/seeds');
    expect(screen.getByText('Which seed pays the most')).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: 'Open user menu' })[0],
    ).toHaveAttribute('title', 'Open user menu');
    expect(
      screen.getAllByRole('button', { name: /^Automatic theme/ }).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText(/Fan site, not for profit/)).toBeInTheDocument();
  });
});
