import {
  Disclosure,
  DisclosureButton,
  DisclosurePanel,
} from '@headlessui/react';
import { ChevronDownIcon } from '@heroicons/react/20/solid';
import { GiftIcon } from '@heroicons/react/24/outline';
import { useTranslations } from 'use-intl';
import { useUniversalGifts } from '../../hooks/useGameData';
import { GiftTastes } from '../GiftTastes';
import { SkeletonCards } from '../Skeleton';
import { CARD } from '../styles';

/** Universal gift tastes behind a disclosure, fetched once it opens. */
const UniversalGiftsBody = () => {
  const t = useTranslations('villagers.universal');
  const { status, tastes } = useUniversalGifts();
  if (status === 'pending')
    return <SkeletonCards label={t('loading')} cards={4} />;
  if (status === 'error')
    return (
      <p className="text-sm text-red-700 dark:text-red-400">{t('error')}</p>
    );
  return <GiftTastes tastes={tastes} />;
};

export const UniversalGifts = () => {
  const t = useTranslations('villagers.universal');
  return (
    <Disclosure as="section" className={CARD}>
      <DisclosureButton className="group flex w-full items-center justify-between gap-x-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600">
        <span className="flex items-center gap-x-3">
          <GiftIcon
            aria-hidden="true"
            className="size-6 text-green-600 dark:text-green-400"
          />
          <span>
            <span className="block text-base font-semibold text-gray-900 dark:text-white">
              {t('title')}
            </span>
            <span className="block text-sm text-gray-500 dark:text-gray-400">
              {t('description')}
            </span>
          </span>
        </span>
        <ChevronDownIcon
          aria-hidden="true"
          className="size-5 shrink-0 text-gray-400 group-data-open:rotate-180"
        />
      </DisclosureButton>
      <DisclosurePanel className="mt-6">
        <UniversalGiftsBody />
      </DisclosurePanel>
    </Disclosure>
  );
};
