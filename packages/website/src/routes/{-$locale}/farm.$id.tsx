import { createFileRoute } from '@tanstack/react-router';
import { useTranslations } from 'use-intl';
import { FarmPlanPage } from '../../components/FarmPlanner/FarmPlanPage';
import { RequireSignIn } from '../../components/SignInPrompt';

export const Route = createFileRoute('/{-$locale}/farm/$id')({
  component: FarmEditorPage,
});

function FarmEditorPage() {
  const { id } = Route.useParams();
  const t = useTranslations('farmPlanner');
  return (
    <RequireSignIn title={t('title')}>
      <FarmPlanPage planId={id} />
    </RequireSignIn>
  );
}
