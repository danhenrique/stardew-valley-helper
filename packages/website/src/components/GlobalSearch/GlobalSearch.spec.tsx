import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setTestSession } from '../../hooks/testSession.spec-helpers';
import { buildVillagers } from '../../lib/villagers';
import { renderWithRouter } from '../renderWithRouter';
import { FISH, PLANTABLES, TEST_VILLAGER } from '../testData';
import { GlobalSearch } from '.';

const loaded = <T,>(data: T) => ({ data, isPending: false, isError: false });

const mocks = vi.hoisted(() => ({
  useMe: vi.fn(),
  useFish: vi.fn(),
  usePlantables: vi.fn(),
  useShops: vi.fn(),
  useFixedEvents: vi.fn(),
  useVillagers: vi.fn(),
}));
vi.mock('../../hooks/useGameData', () => mocks);
vi.mock('../PlantingDrawer', () => ({
  PlantingDrawer: ({ open }: { open: boolean }) =>
    open ? <p>gaveta de plantio</p> : null,
}));
vi.mock('../MachineDrawer', () => ({
  MachineDrawer: ({ open }: { open: boolean }) =>
    open ? <p>gaveta de máquina</p> : null,
}));

const PROFILE = {
  currentDate: { year: 1, season: 'spring', day: 1 },
  communityCenterRestored: false,
  keyToTown: false,
  boatRepaired: false,
  rainToday: false,
};

beforeEach(() => {
  mocks.useMe.mockReturnValue(loaded({ profile: PROFILE }));
  mocks.useFish.mockReturnValue(loaded(FISH));
  mocks.usePlantables.mockReturnValue(loaded(PLANTABLES));
  mocks.useShops.mockReturnValue(loaded([]));
  mocks.useFixedEvents.mockReturnValue(loaded([]));
  mocks.useVillagers.mockReturnValue(loaded(buildVillagers([TEST_VILLAGER])));
});

afterEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

const renderSearch = (initialPath = '/calendar') =>
  renderWithRouter(null, {
    initialPath,
    pages: [
      {
        path: '/{-$locale}/calendar',
        component: () => (
          <>
            <input aria-label="campo" />
            <GlobalSearch />
          </>
        ),
      },
    ],
  });

const dialog = () => screen.queryByRole('dialog');

describe('GlobalSearch', () => {
  it('should open when Ctrl+K is pressed', async () => {
    renderSearch();
    await screen.findByLabelText('campo');
    await userEvent.keyboard('{Control>}k{/Control}');
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('should open when Meta+K is pressed', async () => {
    renderSearch();
    await screen.findByLabelText('campo');
    await userEvent.keyboard('{Meta>}k{/Meta}');
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('should open when / is pressed outside a text field', async () => {
    renderSearch();
    await screen.findByLabelText('campo');
    await userEvent.keyboard('/');
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('should not open when / is typed in a text field', async () => {
    renderSearch();
    const field = await screen.findByLabelText('campo');
    await userEvent.type(field, '/');
    expect(field).toHaveValue('/');
    expect(dialog()).toBeNull();
  });

  it('should open when the search button is clicked', async () => {
    renderSearch();
    await userEvent.click(
      (await screen.findAllByRole('button', { name: 'Buscar' }))[0],
    );
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('should not load game data when the palette has never opened', async () => {
    renderSearch();
    await screen.findByLabelText('campo');
    expect(mocks.useFish).not.toHaveBeenCalled();
    expect(mocks.useVillagers).not.toHaveBeenCalled();
    await userEvent.keyboard('{Control>}k{/Control}');
    await screen.findByRole('dialog');
    expect(mocks.useFish).toHaveBeenCalled();
    expect(mocks.useVillagers).toHaveBeenCalled();
  });

  it('should navigate to the villager page and close when a villager is chosen', async () => {
    const router = renderSearch();
    await screen.findByLabelText('campo');
    await userEvent.keyboard('{Control>}k{/Control}');
    await userEvent.type(
      await screen.findByRole('combobox', { name: 'Buscar no site' }),
      'aldeao{Enter}',
    );
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/villagers/test-villager'),
    );
  });

  it('should keep the /en prefix when navigating', async () => {
    const router = renderSearch('/en/calendar');
    await screen.findByLabelText('campo');
    await userEvent.keyboard('{Control>}k{/Control}');
    await userEvent.type(
      await screen.findByRole('combobox', { name: 'Search the site' }),
      'test villager{Enter}',
    );
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        '/en/villagers/test-villager',
      ),
    );
  });

  it('should link to the fish drawer when a fish is chosen', async () => {
    const router = renderSearch();
    await screen.findByLabelText('campo');
    await userEvent.keyboard('{Control>}k{/Control}');
    await userEvent.type(
      await screen.findByRole('combobox', { name: 'Buscar no site' }),
      'caranguejo{Enter}',
    );
    await waitFor(() =>
      expect(router.state.location.href).toBe('/fish?id=test-crab'),
    );
  });

  it('should open the planting drawer when the action is chosen', async () => {
    renderSearch();
    await screen.findByLabelText('campo');
    await userEvent.keyboard('{Control>}k{/Control}');
    await userEvent.click(
      await screen.findByRole('option', { name: /Adicionar plantio/ }),
    );
    expect(await screen.findByText('gaveta de plantio')).toBeInTheDocument();
    await waitFor(() => expect(dialog()).toBeNull());
  });

  it('should list the chosen entry in Recentes when the palette opens again', async () => {
    renderSearch();
    await screen.findByLabelText('campo');
    await userEvent.keyboard('{Control>}k{/Control}');
    await userEvent.click(
      await screen.findByRole('option', { name: /Adicionar máquina/ }),
    );
    await waitFor(() => expect(dialog()).toBeNull());
    await userEvent.keyboard('{Control>}k{/Control}');
    expect(await screen.findByText('Recentes')).toBeInTheDocument();
    expect(
      JSON.parse(localStorage.getItem('stardew.searchRecent') ?? '[]'),
    ).toEqual([{ kind: 'action', id: 'addMachine' }]);
  });
});

describe('GlobalSearch for guests', () => {
  it('should hide the add actions when nobody signed in', async () => {
    setTestSession('guest');
    renderSearch();
    await screen.findByLabelText('campo');
    await userEvent.keyboard('{Control>}k{/Control}');
    await screen.findByRole('dialog');
    expect(screen.queryByText('Ações')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('option', { name: /Adicionar plantio/ }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Páginas')).toBeInTheDocument();
  });
});
