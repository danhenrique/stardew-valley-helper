import { SparklesIcon } from '@heroicons/react/20/solid';
import { screen } from '@testing-library/react';
import type { CalendarMarker } from '../lib/calendarMarkers';
import { message } from '../lib/message';
import { CalendarDayCell } from './CalendarDayCell';
import { renderWithIntl } from './renderWithIntl';

const marker = (overrides: Partial<CalendarMarker> = {}): CalendarMarker =>
  ({
    key: 'festival:egg',
    label: 'Festival do Ovo',
    kindLabel: message('labels.eventKind.festival'),
    color: 'text-green-700',
    target: { kind: 'none' },
    ...overrides,
  }) as CalendarMarker;

const renderCell = (markers: CalendarMarker[], compact?: boolean) =>
  renderWithIntl(
    <CalendarDayCell
      header={<span>13</span>}
      isToday={false}
      markers={markers}
      compact={compact}
    />,
  );

describe('CalendarDayCell', () => {
  it('should keep the marker label for screen readers on phones when compact', () => {
    renderCell([marker({ Icon: SparklesIcon })], true);
    expect(screen.getByText('Festival do Ovo')).toHaveClass('max-sm:sr-only');
  });

  it('should show a dot when a compact marker has no icon', () => {
    renderCell([marker()], true);
    const item = screen.getByRole('listitem');
    expect(
      item.querySelector('[aria-hidden="true"].rounded-full'),
    ).not.toBeNull();
  });

  it('should not hide the label when the cell is not compact', () => {
    renderCell([marker({ Icon: SparklesIcon })]);
    expect(screen.getByText('Festival do Ovo')).not.toHaveClass(
      'max-sm:sr-only',
    );
    expect(
      screen.getByRole('listitem').querySelector('.rounded-full'),
    ).toBeNull();
  });
});
