import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expectLoading } from '../../components/expectLoading';
import { renderWithRouter } from '../../components/renderWithRouter';
import type { BundleOut } from '../../generated/stardew-valley-api/types.gen';
import { setTestSession } from '../../hooks/testSession.spec-helpers';
import { progressSets } from '../../lib/progress';
import { parseProgressSearch, Route } from './progress';

const mocks = vi.hoisted(() => ({
  useProgress: vi.fn(),
  useToggleProgress: vi.fn(),
  useBundles: vi.fn(),
  useMuseum: vi.fn(),
  useRecipes: vi.fn(),
  useGameEntities: vi.fn(),
}));
vi.mock('../../hooks/useProgress', () => mocks);
vi.mock('../../hooks/useGameNames', () => ({
  useGameNames: () => ({ nameOf: (id: string) => `name:${id}` }),
}));

const Page = Route.options.component as () => React.ReactElement;
const toggle = vi.fn();

const BUNDLES: BundleOut[] = [
  {
    id: 'spring-crops',
    name: { en: 'Spring Crops Bundle', ptBr: 'Conjunto Primavera' },
    roomId: 'pantry',
    roomName: { en: 'Pantry', ptBr: 'Copa' },
    remixed: false,
    slotsRequired: 2,
    requirements: [
      { index: 0, item: 'parsnip', qty: 1, seasons: ['spring'] },
      { index: 1, item: 'potato', qty: 3 },
      { index: 2, item: 'kale', qty: 1 },
    ],
  },
  {
    id: 'remix-vault2500',
    name: { en: '2,500g Bundle', ptBr: 'Conjunto 2.500 ouros' },
    roomId: 'vault',
    roomName: { en: 'Vault', ptBr: 'Cofre' },
    remixed: true,
    slotsRequired: 1,
    requirements: [{ index: 0, gold: 2500 }],
  },
  {
    id: 'remix-only',
    name: { en: 'Remix Only', ptBr: 'Só Remix' },
    roomId: 'pantry',
    roomName: { en: 'Pantry', ptBr: 'Copa' },
    remixed: true,
    slotsRequired: 1,
    requirements: [{ index: 0, item: 'melon', qty: 1 }],
  },
];

const withProgress = (done: Record<string, string[]>) =>
  mocks.useProgress.mockReturnValue({
    done: progressSets(done),
    isPending: false,
    isError: false,
  });

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  mocks.useToggleProgress.mockReturnValue(toggle);
  mocks.useBundles.mockReturnValue({
    data: BUNDLES,
    isPending: false,
    isError: false,
  });
});

describe('parseProgressSearch', () => {
  it('should open the Community Center for a missing or unknown tab', () => {
    expect(parseProgressSearch({})).toEqual({ tab: 'bundles' });
    expect(parseProgressSearch({ tab: 'x' })).toEqual({ tab: 'bundles' });
    expect(parseProgressSearch({ tab: 'museum' })).toEqual({ tab: 'museum' });
  });
});

describe('Progresso route', () => {
  it('should show a skeleton while the progress loads', async () => {
    mocks.useProgress.mockReturnValue({
      done: progressSets(undefined),
      isPending: true,
      isError: false,
    });
    renderWithRouter(null, {
      initialPath: '/progress',
      pages: [{ path: '/{-$locale}/progress', component: Page }],
    });
    expectLoading(await screen.findByText('Carregando progresso...'));
  });

  it('should show standard bundles by room with slot counters and toggle a slot', async () => {
    const user = userEvent.setup();
    withProgress({ bundles: ['spring-crops.0'] });
    renderWithRouter(null, {
      initialPath: '/progress',
      pages: [{ path: '/{-$locale}/progress', component: Page }],
    });
    const pantry = await screen.findByRole('region', { name: 'Copa' });
    expect(within(pantry).getByText('Conjunto Primavera')).toBeInTheDocument();
    expect(within(pantry).queryByText('Só Remix')).toBeNull();
    expect(within(pantry).getByText('1 de 2')).toBeInTheDocument();
    expect(within(pantry).getByText('×3')).toBeInTheDocument();
    const vault = screen.getByRole('region', { name: 'Cofre' });
    expect(within(vault).getByText('2.500g')).toBeInTheDocument();
    expect(screen.getByText('0 de 2 conjuntos · 0%')).toBeInTheDocument();

    expect(screen.getByLabelText('name:parsnip')).toBeChecked();
    await user.click(screen.getByLabelText('name:potato'));
    expect(toggle).toHaveBeenCalledWith({
      tracker: 'bundles',
      itemId: 'spring-crops.1',
      done: true,
    });
  });

  it('should mark a bundle complete and hide it with the hide toggle', async () => {
    const user = userEvent.setup();
    withProgress({ bundles: ['spring-crops.0', 'spring-crops.2'] });
    renderWithRouter(null, {
      initialPath: '/progress',
      pages: [{ path: '/{-$locale}/progress', component: Page }],
    });
    const pantry = await screen.findByRole('region', { name: 'Copa' });
    expect(within(pantry).getByText('Completo')).toBeInTheDocument();
    await user.click(
      screen.getByRole('checkbox', { name: 'Ocultar concluídos' }),
    );
    expect(screen.queryByRole('region', { name: 'Copa' })).toBeNull();
    expect(
      JSON.parse(localStorage.getItem('stardew.progressPrefs') ?? '{}'),
    ).toMatchObject({ hideDone: true });
  });

  it('should switch to remixed bundles and remember the mode', async () => {
    const user = userEvent.setup();
    withProgress({});
    renderWithRouter(null, {
      initialPath: '/progress',
      pages: [{ path: '/{-$locale}/progress', component: Page }],
    });
    await user.click(await screen.findByRole('button', { name: 'Remixados' }));
    expect(screen.getByText('Só Remix')).toBeInTheDocument();
    expect(screen.queryByText('Conjunto Primavera')).toBeNull();
    expect(loadMode()).toBe('remixed');
  });

  it('should list the museum by group and toggle an item', async () => {
    const user = userEvent.setup();
    withProgress({ museum: ['ruby'] });
    mocks.useMuseum.mockReturnValue({
      data: { artifacts: ['anchor'], minerals: ['ruby', 'jade'] },
      isPending: false,
      isError: false,
    });
    renderWithRouter(null, {
      initialPath: '/progress?tab=museum',
      pages: [{ path: '/{-$locale}/progress', component: Page }],
    });
    const minerals = await screen.findByRole('region', { name: 'Minerais' });
    expect(within(minerals).getByText('1 / 2')).toBeInTheDocument();
    expect(screen.getByText('1 de 3 · 33%')).toBeInTheDocument();
    await user.click(screen.getByLabelText('name:ruby'));
    expect(toggle).toHaveBeenCalledWith({
      tracker: 'museum',
      itemId: 'ruby',
      done: false,
    });
  });

  it('should show recipe ingredients', async () => {
    withProgress({});
    mocks.useRecipes.mockReturnValue({
      data: [
        {
          id: 'sashimi',
          ingredients: [
            { category: 'fish', qty: 1 },
            { item: 'wood', qty: 2 },
            { anyOf: ['a', 'b'], qty: 1 },
          ],
        },
      ],
      isPending: false,
      isError: false,
    });
    renderWithRouter(null, {
      initialPath: '/progress?tab=cooking',
      pages: [{ path: '/{-$locale}/progress', component: Page }],
    });
    expect(
      await screen.findByText(
        'Qualquer name:fish · name:wood ×2 · Qualquer um de: name:a, name:b',
      ),
    ).toBeInTheDocument();
    expect(mocks.useRecipes).toHaveBeenCalledWith('cooking');
  });

  it('should show monster goals with kills and reward', async () => {
    withProgress({});
    mocks.useGameEntities.mockReturnValue({
      data: [
        {
          type: 'monster-goals',
          id: 'bats',
          name: { en: 'Bats', ptBr: 'Morcegos' },
          attributes: { killsRequired: 200, reward: 'vampire-ring' },
        },
      ],
      isPending: false,
      isError: false,
    });
    renderWithRouter(null, {
      initialPath: '/progress?tab=monsters',
      pages: [{ path: '/{-$locale}/progress', component: Page }],
    });
    expect(
      await screen.findByText('200 abates · Recompensa: name:vampire-ring'),
    ).toBeInTheDocument();
  });

  it('should order achievements and show their description', async () => {
    withProgress({});
    mocks.useGameEntities.mockReturnValue({
      data: [
        {
          type: 'achievements',
          id: 'achievement-2',
          name: { en: 'Second', ptBr: 'Segunda' },
          attributes: { order: 2 },
        },
        {
          type: 'achievements',
          id: 'achievement-1',
          name: { en: 'First', ptBr: 'Primeira' },
          attributes: { order: 1, description: { en: 'Earn', ptBr: 'Ganhe' } },
        },
      ],
      isPending: false,
      isError: false,
    });
    renderWithRouter(null, {
      initialPath: '/progress?tab=achievements',
      pages: [{ path: '/{-$locale}/progress', component: Page }],
    });
    await screen.findByText('Ganhe');
    const names = screen
      .getAllByRole('checkbox')
      .map((box) => (box as HTMLInputElement).labels?.[0]?.textContent);
    expect(names.filter((name) => name !== 'Ocultar concluídos')).toEqual([
      'Primeira',
      'Segunda',
    ]);
  });
});

const loadMode = () =>
  JSON.parse(localStorage.getItem('stardew.progressPrefs') ?? '{}').bundleMode;

describe('Progresso route for guests', () => {
  it('should invite guests to sign in without loading progress when nobody signed in', async () => {
    setTestSession('guest');
    renderWithRouter(null, {
      initialPath: '/progress',
      pages: [{ path: '/{-$locale}/progress', component: Page }],
    });
    expect(
      await screen.findByRole('button', { name: 'Entrar' }),
    ).toBeInTheDocument();
    expect(mocks.useProgress).not.toHaveBeenCalled();
  });
});
