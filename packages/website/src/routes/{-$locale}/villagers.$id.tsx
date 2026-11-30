import { createFileRoute } from '@tanstack/react-router';
import { useTranslations } from 'use-intl';
import { SkeletonPage } from '../../components/Skeleton';
import { VillagerDetailPage } from '../../components/Villagers/VillagerDetailPage';
import { useMe } from '../../hooks/useGameData';

export const Route = createFileRoute('/{-$locale}/villagers/$id')({
  component: VillagerPage,
});

function VillagerPage() {
  const { id } = Route.useParams();
  const t = useTranslations('villagers');
  const me = useMe();
  if (me.isPending) return <SkeletonPage label={t('loading')} rows={6} />;
  const profile = me.data?.profile;
  if (me.isError || !profile) {
    return (
      <p className="text-sm text-red-700 dark:text-red-400">{t('loadError')}</p>
    );
  }
  return <VillagerDetailPage villagerId={id} today={profile.currentDate} />;
}
