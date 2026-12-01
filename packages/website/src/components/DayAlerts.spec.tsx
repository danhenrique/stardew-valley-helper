import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { FixedEvent } from '../lib/events';
import { DayAlerts } from './DayAlerts';
import { renderWithRouter } from './renderWithRouter';

vi.mock('./RainFishModal', () => ({
  RainFishModal: ({ open }: { open: boolean }) =>
    open ? <p>peixes de chuva abertos</p> : null,
}));

const festival = (shopsClosed?: boolean): FixedEvent => ({
  id: 'festival:egg-festival',
  kind: 'festival',
  refId: 'egg-festival',
  season: 'spring',
  day: 13,
  name: { en: 'Egg Festival', ptBr: 'Festival do Ovo' },
  ...(shopsClosed !== undefined && { shopsClosed }),
});

const alertsRegion = () =>
  screen.findByRole('region', { name: 'Alertas do dia' });

describe('DayAlerts', () => {
  it('should render nothing when there is no alert', () => {
    renderWithRouter(<DayAlerts alerts={[]} season="spring" />);
    expect(
      screen.queryByRole('region', { name: 'Alertas do dia' }),
    ).not.toBeInTheDocument();
  });

  it('should open the rain fish modal when Ver peixes de chuva is clicked', async () => {
    renderWithRouter(<DayAlerts alerts={[{ kind: 'rain' }]} season="spring" />);
    await alertsRegion();
    expect(screen.getByText('Está chovendo hoje')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: /Ver peixes de chuva/ }),
    );
    expect(screen.getByText('peixes de chuva abertos')).toBeInTheDocument();
  });

  it('should link to the festival when there is a festival alert', async () => {
    renderWithRouter(
      <DayAlerts
        alerts={[{ kind: 'festival', event: festival() }]}
        season="spring"
      />,
    );
    await alertsRegion();
    expect(screen.getByText('Hoje tem Festival do Ovo.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ver evento/ })).toHaveAttribute(
      'href',
      '/events/festival%3Aegg-festival',
    );
  });

  it('should say the shops close when the festival closes them', async () => {
    renderWithRouter(
      <DayAlerts
        alerts={[{ kind: 'festival', event: festival(true) }]}
        season="spring"
      />,
    );
    await alertsRegion();
    expect(
      screen.getByText('Hoje tem Festival do Ovo, e as lojas fecham.'),
    ).toBeInTheDocument();
  });

  it('should count the days left when the season is ending', async () => {
    renderWithRouter(
      <DayAlerts
        alerts={[{ kind: 'seasonEnd', daysLeft: 3, season: 'spring', lost: 0 }]}
        season="spring"
      />,
    );
    await alertsRegion();
    expect(
      screen.getByText('Faltam 3 dias para o fim da Primavera.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/antes da colheita/)).not.toBeInTheDocument();
  });

  it('should say last day and the lost plantings when it is day 28', async () => {
    renderWithRouter(
      <DayAlerts
        alerts={[{ kind: 'seasonEnd', daysLeft: 0, season: 'spring', lost: 2 }]}
        season="spring"
      />,
    );
    await alertsRegion();
    expect(screen.getByText('Último dia da Primavera.')).toBeInTheDocument();
    expect(
      screen.getByText('2 plantios morrem antes da colheita.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ver plantios/ })).toHaveAttribute(
      'href',
      '/farming?tab=plantings',
    );
  });

  it('should name winter with its article when winter ends', async () => {
    renderWithRouter(
      <DayAlerts
        alerts={[{ kind: 'seasonEnd', daysLeft: 0, season: 'winter', lost: 0 }]}
        season="winter"
      />,
    );
    await alertsRegion();
    expect(screen.getByText('Último dia do Inverno.')).toBeInTheDocument();
  });

  it('should use the English texts when the locale is en', async () => {
    renderWithRouter(
      <DayAlerts
        alerts={[
          { kind: 'festival', event: festival(true) },
          { kind: 'seasonEnd', daysLeft: 1, season: 'spring', lost: 1 },
        ]}
        season="spring"
      />,
      { locale: 'en' },
    );
    await screen.findByRole('region', { name: "Today's alerts" });
    expect(
      screen.getByText('Egg Festival is today, and the shops close.'),
    ).toBeInTheDocument();
    expect(screen.getByText('1 day left in Spring.')).toBeInTheDocument();
    expect(
      screen.getByText('1 planting dies before its harvest.'),
    ).toBeInTheDocument();
  });
});
