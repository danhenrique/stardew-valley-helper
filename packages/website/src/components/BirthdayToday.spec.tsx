import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { buildEvents } from '../lib/events';
import { emptyTastes, type GiftEntry } from '../lib/gifts';
import { BirthdayToday } from './BirthdayToday';
import { expectLoading } from './expectLoading';
import { renderWithRouter } from './renderWithRouter';
import { TEST_VILLAGER } from './testData';

const mocks = vi.hoisted(() => ({ useVillagerGifts: vi.fn() }));
vi.mock('../hooks/useGameData', () => mocks);
vi.mock('../hooks/useGameNames', () => ({
  useGameNames: () => ({ nameOf: (id: string) => `nome ${id}` }),
}));

const [birthday] = buildEvents({
  festivals: [],
  villagers: [TEST_VILLAGER],
  foraging: [],
  plantables: [],
});

const item = (id: string): GiftEntry => ({ kind: 'item', id, except: [] });
const loving = (loves: GiftEntry[]) => ({
  status: 'success',
  tastes: { ...emptyTastes(), loves },
});

afterEach(() => vi.clearAllMocks());

const renderCard = async () => {
  renderWithRouter(<BirthdayToday event={birthday} />);
  return screen.findByRole('heading', { name: 'Aniversário de Aldeão Teste' });
};

const chips = () =>
  within(screen.getByRole('list', { name: 'Presentes amados' }))
    .getAllByRole('listitem')
    .map((chip) => chip.textContent);

describe('BirthdayToday', () => {
  it('should list the loved gifts when they load', async () => {
    mocks.useVillagerGifts.mockReturnValue(
      loving([item('amethyst'), item('pumpkin')]),
    );
    await renderCard();
    expect(chips()).toEqual(['nome amethyst', 'nome pumpkin']);
  });

  it('should show 8 chips and +N mais when there are more loved gifts', async () => {
    mocks.useVillagerGifts.mockReturnValue(
      loving(Array.from({ length: 10 }, (_, i) => item(`gift-${i}`))),
    );
    await renderCard();
    expect(chips()).toHaveLength(8);
    expect(screen.getByText('+2 mais')).toBeInTheDocument();
  });

  it('should open the full gifts modal when +N mais is tapped', async () => {
    mocks.useVillagerGifts.mockReturnValue(
      loving(Array.from({ length: 10 }, (_, i) => item(`gift-${i}`))),
    );
    await renderCard();
    await userEvent.click(screen.getByRole('button', { name: '+2 mais' }));
    expect(
      await screen.findByRole('dialog', {
        name: 'Aniversário de Aldeão Teste',
      }),
    ).toBeInTheDocument();
  });

  it('should name a category gift when the loved entry is a category', async () => {
    mocks.useVillagerGifts.mockReturnValue(
      loving([{ kind: 'category', id: 'fruit', except: [] }]),
    );
    await renderCard();
    expect(chips()).toEqual(['nome fruit']);
  });

  it('should open the full gifts modal when Ver todos os presentes is clicked', async () => {
    mocks.useVillagerGifts.mockReturnValue(loving([item('amethyst')]));
    await renderCard();
    await userEvent.click(
      screen.getByRole('button', { name: 'Ver todos os presentes' }),
    );
    expect(
      await screen.findByRole('dialog', {
        name: 'Aniversário de Aldeão Teste',
      }),
    ).toBeInTheDocument();
  });

  it('should link to the villager page when rendered', async () => {
    mocks.useVillagerGifts.mockReturnValue(loving([item('amethyst')]));
    await renderCard();
    expect(
      screen.getByRole('link', { name: 'Página do morador' }),
    ).toHaveAttribute('href', '/villagers/test-villager');
  });

  it('should show the loading list when gifts are loading', async () => {
    mocks.useVillagerGifts.mockReturnValue({
      status: 'pending',
      tastes: emptyTastes(),
    });
    await renderCard();
    expectLoading(screen.getByText('Carregando presentes...'));
  });

  it('should show the error when gifts fail', async () => {
    mocks.useVillagerGifts.mockReturnValue({
      status: 'error',
      tastes: emptyTastes(),
    });
    await renderCard();
    expect(
      screen.getByText('Não foi possível carregar os presentes.'),
    ).toBeInTheDocument();
  });

  it('should say there are no loved gifts when the tier is empty', async () => {
    mocks.useVillagerGifts.mockReturnValue(loving([]));
    await renderCard();
    expect(
      screen.getByText('Sem presentes amados nos dados.'),
    ).toBeInTheDocument();
  });
});
