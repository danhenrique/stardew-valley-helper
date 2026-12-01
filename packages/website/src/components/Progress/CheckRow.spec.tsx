import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithIntl } from '../renderWithIntl';
import { CheckRow } from './CheckRow';

const renderRow = (onChange = vi.fn(), children?: React.ReactNode) => {
  renderWithIntl(
    <ul>
      <CheckRow
        iconId="parsnip"
        name="Chirívia"
        detail="Pacote da primavera"
        checked={false}
        onChange={onChange}
      >
        {children}
      </CheckRow>
    </ul>,
  );
  return onChange;
};

describe('CheckRow', () => {
  it('should let the whole row toggle the item when the row renders', () => {
    renderRow();
    const label = screen.getByText('Chirívia');
    expect(label).toHaveClass('after:absolute', 'after:inset-0');
    // The cover spans the whole row, padding included, not only the text line.
    expect(label.closest('li')).toHaveClass('relative', 'py-3');
    expect(label.closest('li')?.firstElementChild).not.toHaveClass('relative');
  });

  it('should toggle the item when the name is tapped', async () => {
    const onChange = renderRow();
    await userEvent.click(screen.getByText('Chirívia'));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('should keep extra content above the row cover when the row has children', () => {
    renderRow(vi.fn(), <button type="button">ingredientes</button>);
    expect(
      screen.getByRole('button', { name: 'ingredientes' }).parentElement,
    ).toHaveClass('relative', 'z-10');
  });
});
