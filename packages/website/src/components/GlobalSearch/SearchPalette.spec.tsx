import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import type { SearchEntry } from '../../lib/search';
import { renderWithIntl } from '../renderWithIntl';
import { SearchPalette } from './SearchPalette';

const ABIGAIL: SearchEntry = {
  kind: 'villager',
  id: 'abigail',
  names: { ptBr: 'Abigail', en: 'Abigail' },
  target: { to: '/{-$locale}/villagers/$id', params: { id: 'abigail' } },
};
const TUNA: SearchEntry = {
  kind: 'fish',
  id: 'tuna',
  names: { ptBr: 'Atum', en: 'Tuna' },
  detail: 'Oceano',
  target: { to: '/{-$locale}/fish', search: { id: 'tuna' } },
};
const SEEDS_PAGE: SearchEntry = {
  kind: 'page',
  id: 'seeds',
  names: { ptBr: 'Sementes', en: 'Sementes' },
  target: { to: '/{-$locale}/seeds' },
};
const ADD_PLANTING: SearchEntry = {
  kind: 'action',
  id: 'addPlanting',
  names: { ptBr: 'Adicionar plantio', en: 'Adicionar plantio' },
  target: { action: 'addPlanting' },
};

const renderPalette = (
  props: Partial<ComponentProps<typeof SearchPalette>> = {},
) => {
  const onChoose = vi.fn();
  renderWithIntl(
    <SearchPalette
      open
      onClose={vi.fn()}
      entries={[ABIGAIL, TUNA]}
      recent={[]}
      pages={[SEEDS_PAGE]}
      actions={[ADD_PLANTING]}
      loading={false}
      failed={false}
      onChoose={onChoose}
      {...props}
    />,
  );
  return {
    onChoose,
    input: screen.getByRole('combobox', { name: 'Buscar no site' }),
  };
};

describe('SearchPalette', () => {
  it('should show Recentes, Ações and Páginas when the query is blank', () => {
    renderPalette({ recent: [TUNA] });
    expect(screen.getByText('Recentes')).toBeInTheDocument();
    expect(screen.getByText('Ações')).toBeInTheDocument();
    expect(screen.getByText('Páginas')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Atum/ })).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: /Adicionar plantio/ }),
    ).toBeInTheDocument();
  });

  it('should hide Recentes when nothing was chosen yet', () => {
    renderPalette();
    expect(screen.queryByText('Recentes')).toBeNull();
  });

  it('should show grouped results and the other-language name when typing', async () => {
    const { input } = renderPalette();
    await userEvent.type(input, 'tuna');
    expect(screen.getByText('Peixes')).toBeInTheDocument();
    const option = screen.getByRole('option', { name: /Atum/ });
    expect(within(option).getByText('Tuna · Oceano')).toBeInTheDocument();
    expect(screen.queryByText('Páginas')).toBeNull();
  });

  it('should call onChoose with the entry when Enter is pressed', async () => {
    const { input, onChoose } = renderPalette();
    await userEvent.type(input, 'abi{Enter}');
    expect(onChoose).toHaveBeenCalledWith(ABIGAIL);
  });

  it('should show the empty message and hint when nothing matches', async () => {
    const { input } = renderPalette();
    await userEvent.type(input, 'zzz');
    expect(screen.getByText('Nada encontrado para “zzz”.')).toBeInTheDocument();
    expect(
      screen.getByText('Tente o nome em inglês ou em português.'),
    ).toBeInTheDocument();
  });

  it('should show the loading footer when sources are loading', () => {
    renderPalette({ loading: true });
    expect(screen.getByText('Carregando…')).toBeInTheDocument();
  });

  it('should show the partial footer when a source failed', () => {
    renderPalette({ failed: true });
    expect(
      screen.getByText('Alguns resultados não carregaram.'),
    ).toBeInTheDocument();
  });

  it('should treat a punctuation-only query as blank when typed', async () => {
    const { input } = renderPalette();
    await userEvent.type(input, '-');
    expect(screen.getByText('Ações')).toBeInTheDocument();
    expect(screen.queryByText(/Nada encontrado/)).toBeNull();
  });
});
