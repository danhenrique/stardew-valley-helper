import { createFileRoute } from '@tanstack/react-router';
import { useTranslations } from 'use-intl';
import { SkeletonPage } from '../../components/Skeleton';
import { VillagerDirectory } from '../../components/Villagers/VillagerDirectory';
import { useMe, useVillagers } from '../../hooks/useGameData';

export const Route = createFileRoute('/{-$locale}/villagers/')({
  component: VillagersPage,
});

function VillagersPage() {
  const t = useTranslations('villagers');
  const me = useMe();
  const villagers = useVillagers();

  if (me.isPending || villagers.isPending) {
    return <SkeletonPage label={t('loading')} rows={8} />;
  }
  const profile = me.data?.profile;
  if (me.isError || villagers.isError || !profile || !villagers.data) {
    return (
      <p className="text-sm text-red-700 dark:text-red-400">{t('loadError')}</p>
    );
  }
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
        {t('title')}
      </h1>
      <VillagerDirectory
        villagers={villagers.data}
        today={profile.currentDate}
      />
    </div>
  );
}
