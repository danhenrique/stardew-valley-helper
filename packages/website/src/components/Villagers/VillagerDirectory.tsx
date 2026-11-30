import { useState } from 'react';
import { useLocale, useTranslations } from 'use-intl';
import type { GameDateIn } from '../../generated/stardew-valley-api/types.gen';
import type { Locale } from '../../lib/locale';
import {
  listVillagers,
  type Villager,
  type VillagerFilter,
  type VillagerSort,
} from '../../lib/villagers';
import { SearchField } from '../form/SearchField';
import { SegmentedButtons } from '../form/SegmentedButtons';
import { UniversalGifts } from './UniversalGifts';
import { VillagerCard } from './VillagerCard';

/** Searchable villager cards (next birthday first by default) and the universal gifts. */
export const VillagerDirectory = ({
  villagers,
  today,
}: {
  villagers: Villager[];
  today: GameDateIn;
}) => {
  const t = useTranslations('villagers');
  const locale = useLocale() as Locale;
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<VillagerFilter>('all');
  const [sort, setSort] = useState<VillagerSort>('birthday');
  const shown = listVillagers(villagers, {
    query,
    filter,
    sort,
    today,
    locale,
  });

  return (
    <div className="space-y-6">
      <UniversalGifts />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SearchField
          label={t('search')}
          placeholder={t('searchPlaceholder')}
          value={query}
          onChange={setQuery}
        />
        <SegmentedButtons<VillagerFilter>
          label={t('filter')}
          value={filter}
          options={[
            { value: 'all', label: t('filterAll') },
            { value: 'marriageable', label: t('filterMarriageable') },
          ]}
          onChange={setFilter}
        />
        <SegmentedButtons<VillagerSort>
          label={t('sort')}
          value={sort}
          options={[
            { value: 'birthday', label: t('sortBirthday') },
            { value: 'name', label: t('sortName') },
          ]}
          onChange={setSort}
        />
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">{t('empty')}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((villager) => (
            <VillagerCard key={villager.id} villager={villager} today={today} />
          ))}
        </ul>
      )}
    </div>
  );
};
