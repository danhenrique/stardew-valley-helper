import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expectLoading } from '../../components/expectLoading';
import { renderWithRouter } from '../../components/renderWithRouter';
import type { Villager } from '../../lib/villagers';
import { Route } from './villagers.index';

const mocks = vi.hoisted(() => ({
  useMe: vi.fn(),
  useVillagers: vi.fn(),
  useUniversalGifts: vi.fn(),
}));
vi.mock('../../hooks/useGameData', () => mocks);
vi.mock('../../hooks/useGameNames', () => ({
  useGameNames: () => ({ nameOf: (id: string) => id }),
}));

const Page = Route.options.component as () => React.ReactElement;

const VILLAGERS: Villager[] = [
  {
    id: 'ana',
    name: { en: 'Ana', ptBr: 'Ana' },
    birthday: { season: 'summer', day: 1 },
    marriageable: true,
  },
  {
    id: 'bob',
    name: { en: 'Bob', ptBr: 'Bob' },
    birthday: { season: 'spring', day: 4 },
    marriageable: false,
  },
  {
    id: 'cid',
    name: { en: 'Cid', ptBr: 'Cid' },
    birthday: { season: 'spring', day: 3 },
    marriageable: false,
  },
];

const me = {
  data: { profile: { currentDate: { year: 1, season: 'spring', day: 3 } } },
  isPending: false,
  isError: false,
};

const cardNames = () =>
  screen
    .getAllByRole('heading', { level: 3 })
    .map((heading) => heading.textContent);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.useMe.mockReturnValue(me);
  mocks.useUniversalGifts.mockReturnValue({
    status: 'success',
    tastes: { loves: [], likes: [], neutral: [], dislikesOrHates: [] },
  });
});

describe('Moradores route', () => {
  it('should show a skeleton while villagers load', async () => {
    mocks.useVillagers.mockReturnValue({ isPending: true, isError: false });
    renderWithRouter(<Page />);
    expectLoading(await screen.findByText('Carregando moradores...'));
  });

  it('should show the error message when villagers fail to load', async () => {
    mocks.useVillagers.mockReturnValue({ isPending: false, isError: true });
    renderWithRouter(<Page />);
    expect(
      await screen.findByText(
        'Não foi possível carregar os moradores. Recarregue a página.',
      ),
    ).toBeInTheDocument();
  });

  it('should list the next birthdays first with a countdown', async () => {
    mocks.useVillagers.mockReturnValue({
      data: VILLAGERS,
      isPending: false,
      isError: false,
    });
    renderWithRouter(<Page />);
    await screen.findByRole('heading', { name: 'Moradores' });
    expect(cardNames()).toEqual(['Cid', 'Bob', 'Ana']);
    const cid = screen.getByRole('link', { name: /Cid/ });
    expect(within(cid).getByText('Aniversário hoje!')).toBeInTheDocument();
    expect(cid).toHaveAttribute('href', '/villagers/cid');
    expect(
      within(screen.getByRole('link', { name: /Bob/ })).getByText(
        'Aniversário amanhã',
      ),
    ).toBeInTheDocument();
  });

  it('should filter marriage candidates, sort by name and search', async () => {
    const user = userEvent.setup();
    mocks.useVillagers.mockReturnValue({
      data: VILLAGERS,
      isPending: false,
      isError: false,
    });
    renderWithRouter(<Page />);
    await screen.findByRole('heading', { name: 'Moradores' });
    await user.click(screen.getByRole('button', { name: 'Nome' }));
    expect(cardNames()).toEqual(['Ana', 'Bob', 'Cid']);
    await user.click(screen.getByRole('button', { name: 'Casáveis' }));
    expect(cardNames()).toEqual(['Ana']);
    await user.click(screen.getByRole('button', { name: 'Todos' }));
    await user.type(screen.getByLabelText('Buscar moradores'), 'zzz');
    expect(
      screen.getByText('Nenhum morador corresponde a estes filtros.'),
    ).toBeInTheDocument();
  });
});
