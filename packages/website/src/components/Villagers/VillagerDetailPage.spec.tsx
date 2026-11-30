import { screen } from '@testing-library/react';
import { emptyTastes } from '../../lib/gifts';
import { renderWithRouter } from '../renderWithRouter';
import { VillagerDetailPage } from './VillagerDetailPage';

const mocks = vi.hoisted(() => ({
  useVillager: vi.fn(),
  useMovieNames: vi.fn(),
}));
vi.mock('../../hooks/useGameData', () => mocks);
vi.mock('../../hooks/useGameNames', () => ({
  useGameNames: () => ({ nameOf: (id: string) => `name:${id}` }),
}));

const TODAY = { year: 1, season: 'spring' as const, day: 1 };

const villager = {
  id: 'ana',
  name: { en: 'Ana', ptBr: 'Ana' },
  birthday: { season: 'spring' as const, day: 3 },
  marriageable: true,
};

const render = () =>
  renderWithRouter(<VillagerDetailPage villagerId="ana" today={TODAY} />);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.useMovieNames.mockReturnValue({
    data: { 'mov-1': { en: 'Movie', ptBr: 'Filme' } },
  });
});

describe('VillagerDetailPage', () => {
  it('should show birthday, marriage, gifts and movie tastes', async () => {
    mocks.useVillager.mockReturnValue({
      isPending: false,
      isError: false,
      notFound: false,
      data: {
        villager,
        gifts: {
          ...emptyTastes(),
          loves: [{ kind: 'item', id: 'ruby', except: [] }],
        },
        movies: {
          loved: { movies: ['mov-1'], snacks: [] },
          liked: { movies: [], snacks: ['popcorn'] },
        },
      },
    });
    render();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ana' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Primavera 3')).toBeInTheDocument();
    expect(screen.getByText('Aniversário em 2 dias')).toBeInTheDocument();
    expect(screen.getByText('Casável')).toBeInTheDocument();
    expect(screen.getByText('name:ruby')).toBeInTheDocument();
    expect(screen.getByText('Filme')).toBeInTheDocument();
    expect(screen.getByText('name:popcorn')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Todos os moradores' }),
    ).toHaveAttribute('href', '/villagers');
  });

  it('should say when the villager has no movie or gift tastes', async () => {
    mocks.useVillager.mockReturnValue({
      isPending: false,
      isError: false,
      notFound: false,
      data: {
        villager: { ...villager, marriageable: false },
        gifts: emptyTastes(),
        movies: {
          loved: { movies: [], snacks: [] },
          liked: { movies: [], snacks: [] },
        },
      },
    });
    render();
    expect(
      await screen.findByText('Nenhum gosto de presente registrado.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Nenhuma preferência de cinema registrada.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Não é casável')).toBeInTheDocument();
  });

  it('should tell an unknown villager apart from a load error', async () => {
    mocks.useVillager.mockReturnValue({
      isPending: false,
      isError: true,
      notFound: true,
    });
    render();
    expect(
      await screen.findByText('Morador não encontrado.'),
    ).toBeInTheDocument();
  });
});
