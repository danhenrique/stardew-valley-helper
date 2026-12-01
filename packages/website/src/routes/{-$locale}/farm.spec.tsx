import { screen } from '@testing-library/react';
import { renderWithRouter } from '../../components/renderWithRouter';
import { setTestSession } from '../../hooks/testSession.spec-helpers';
import { Route as EditorRoute } from './farm.$id';
import { Route as ListRoute } from './farm.index';

const plans = vi.hoisted(() => ({
  useFarmPlans: vi.fn(),
  useFarmPlan: vi.fn(),
}));
vi.mock('../../hooks/useFarmPlans', () => plans);

const List = ListRoute.options.component as () => React.ReactElement;
const Editor = EditorRoute.options.component as () => React.ReactElement;

describe('Fazenda routes for guests', () => {
  it('should invite guests to sign in on the plan list when nobody signed in', async () => {
    setTestSession('guest');
    renderWithRouter(null, {
      initialPath: '/farm',
      pages: [{ path: '/{-$locale}/farm/', component: List }],
    });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Fazenda' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument();
    expect(plans.useFarmPlans).not.toHaveBeenCalled();
  });

  it('should invite guests to sign in on a plan when nobody signed in', async () => {
    setTestSession('guest');
    renderWithRouter(null, {
      initialPath: '/farm/plan-1',
      pages: [{ path: '/{-$locale}/farm/$id', component: Editor }],
    });
    expect(
      await screen.findByRole('button', { name: 'Entrar' }),
    ).toBeInTheDocument();
    expect(plans.useFarmPlan).not.toHaveBeenCalled();
  });
});
