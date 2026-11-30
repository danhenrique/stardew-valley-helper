import { cleanup, screen } from '@testing-library/react';
import { expectLoading } from '../../components/expectLoading';
import { renderWithRouter } from '../../components/renderWithRouter';
import { FISH } from '../../components/testData';
import { parseFishSearch, Route } from './fish';

const mocks = vi.hoisted(() => ({ useMe: vi.fn(), useFish: vi.fn() }));
vi.mock('../../hooks/useGameData', () => mocks);

const Page = Route.options.component as () => React.ReactElement;

const profile = (season: string, rainToday: boolean) => ({
  data: {
    profile: { currentDate: { year: 1, season, day: 3 }, rainToday },
  },
  isPending: false,
});

describe('Peixes route', () => {
  beforeEach(() => localStorage.clear());

  it('should show a skeleton while fish load', async () => {
    mocks.useMe.mockReturnValue(profile('spring', false));
    mocks.useFish.mockReturnValue({
      data: undefined,
      isPending: true,
      isError: false,
    });
    renderWithRouter(<Page />);
    expectLoading(await screen.findByText('Carregando peixes...'));
  });

  it('should show the error message when fish fail to load', async () => {
    mocks.useMe.mockReturnValue(profile('spring', false));
    mocks.useFish.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
    });
    renderWithRouter(<Page />);
    expect(
      await screen.findByText(
        'Não foi possível carregar os peixes. Recarregue a página.',
      ),
    ).toBeInTheDocument();
  });

  it('should start on the profile season and on Chuva when it rains', async () => {
    localStorage.setItem(
      'stardew.fishPrefs',
      JSON.stringify({ season: 'spring', weather: 'all', kind: 'all' }),
    );
    mocks.useMe.mockReturnValue(profile('winter', true));
    mocks.useFish.mockReturnValue({
      data: FISH,
      isPending: false,
      isError: false,
    });
    renderWithRouter(<Page />);
    expect(
      await screen.findByRole('button', { name: 'Chuva' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Caranguejo Teste')).toBeInTheDocument();
    expect(screen.queryByText('Duas Janelas')).not.toBeInTheDocument();
  });

  it('should render under /en/fish', async () => {
    mocks.useMe.mockReturnValue(profile('winter', true));
    mocks.useFish.mockReturnValue({
      data: FISH,
      isPending: false,
      isError: false,
    });
    const router = renderWithRouter(null, {
      initialPath: '/en/fish',
      pages: [{ path: '/{-$locale}/fish', component: Page }],
    });
    expect(await screen.findByRole('button', { name: 'Rain' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(router.state.location.pathname).toBe('/en/fish');
  });
});

describe('Fish route in English', () => {
  beforeEach(() => localStorage.clear());

  it('should show the English heading, loading text and error under /en', async () => {
    mocks.useMe.mockReturnValue(profile('spring', false));
    mocks.useFish.mockReturnValue({
      data: undefined,
      isPending: true,
      isError: false,
    });
    renderWithRouter(<Page />, { locale: 'en' });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Fish' }),
    ).toBeInTheDocument();
    expectLoading(await screen.findByText('Loading fish...'));
    cleanup();
    mocks.useFish.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
    });
    renderWithRouter(<Page />, { locale: 'en' });
    expect(
      await screen.findByText('Could not load the fish. Reload the page.'),
    ).toBeInTheDocument();
  });
});

describe('Peixes route deep link', () => {
  beforeEach(() => localStorage.clear());

  it('should open the fish drawer when the URL has its id', async () => {
    mocks.useMe.mockReturnValue(profile('spring', false));
    mocks.useFish.mockReturnValue({
      data: FISH,
      isPending: false,
      isError: false,
    });
    renderWithRouter(null, {
      initialPath: '/fish?id=test-two-windows',
      pages: [{ path: '/{-$locale}/fish', component: Page }],
    });
    const drawer = await screen.findByRole('dialog');
    expect(drawer).toHaveTextContent('Duas Janelas');
  });

  it('should keep only a non-empty string id when parsing the search', () => {
    expect(parseFishSearch({ id: 'tuna' })).toEqual({ id: 'tuna' });
    expect(parseFishSearch({ id: '' })).toEqual({});
    expect(parseFishSearch({ id: 3 })).toEqual({});
    expect(parseFishSearch({})).toEqual({});
  });
});
