import { createFileRoute } from '@tanstack/react-router';
import clsx from 'clsx';
import { useState } from 'react';
import { useTranslations } from 'use-intl';
import { BirthdayToday } from '../../components/BirthdayToday';
import { DayAlerts } from '../../components/DayAlerts';
import { machineCatalogStatus } from '../../components/MachineCatalogNotice';
import { MachineDrawer } from '../../components/MachineDrawer';
import { OnboardingDialog } from '../../components/Onboarding/OnboardingDialog';
import { OpenShops } from '../../components/OpenShops';
import { PlantingDrawer } from '../../components/PlantingDrawer';
import { SignInPrompt } from '../../components/SignInPrompt';
import {
  Skeleton,
  SkeletonCardBody,
  SkeletonDays,
} from '../../components/Skeleton';
import { TodayList } from '../../components/TodayList';
import { TodayReminders } from '../../components/TodayReminders';
import { UpcomingDays } from '../../components/UpcomingDays';
import type { MeOut } from '../../generated/stardew-valley-api/types.gen';
import {
  useFixedEvents,
  useMachines,
  useMe,
  usePlantables,
  useReminders,
  useShops,
} from '../../hooks/useGameData';
import { usePlantableNames } from '../../hooks/usePlantableNames';
import { useSession } from '../../hooks/useSession';
import { dayAlerts } from '../../lib/dayAlerts';
import { eventsToday } from '../../lib/events';
import { isFreshPlayer, onboardingDone } from '../../lib/onboarding';

/**
 * Welcomes a fresh player. Decided once, when the page first has the player's data: saving the
 * profile makes the player non-fresh at once (optimistic update), and the dialog must stay on its
 * last step; closing it keeps it closed even if the browser cannot store that.
 */
const HomeOnboarding = ({
  me,
  onAddPlanting,
  onSignIn,
}: {
  me: MeOut;
  onAddPlanting?: () => void;
  onSignIn?: () => void;
}) => {
  const [open, setOpen] = useState(
    () => !onboardingDone() && isFreshPlayer(me),
  );
  if (!open) return null;
  return (
    <OnboardingDialog
      open
      profile={me.profile}
      onClose={() => setOpen(false)}
      onAddPlanting={onAddPlanting}
      onSignIn={onSignIn}
    />
  );
};

export const Route = createFileRoute('/{-$locale}/')({
  component: TodayPage,
});

function TodayPage() {
  const t = useTranslations('today');
  // Guests get the whole day except their own plantings and machines (an account keeps those).
  const session = useSession();
  const guest = session.status === 'guest';
  const me = useMe();
  const plantables = usePlantables();
  const machines = useMachines();
  const events = useFixedEvents();
  const reminders = useReminders();
  const shops = useShops();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [machineDrawerOpen, setMachineDrawerOpen] = useState(false);
  const names = usePlantableNames(plantables.data);

  const profile = me.data?.profile;
  // Events decide the alerts and the birthday card above Hoje: waiting for them keeps the
  // cards from jumping down after the player starts tapping.
  if (me.isPending || plantables.isPending || events.isPending) {
    return (
      <Skeleton label={t('loading')} className="space-y-10">
        <SkeletonCardBody rows={3} />
        <SkeletonCardBody rows={4} />
        <SkeletonDays days={7} />
      </Skeleton>
    );
  }
  if (me.isError || plantables.isError || !profile) {
    return (
      <p className="text-sm text-red-700 dark:text-red-400">{t('loadError')}</p>
    );
  }

  const openDrawer = () => setDrawerOpen(true);
  const playerMachines = me.data.machines ?? [];
  const machineCatalog = machines.data ?? [];

  const fixedEvents = events.data ?? [];
  const alerts = dayAlerts({
    profile,
    events: fixedEvents,
    plantings: me.data.plantings,
  });
  const birthdays = eventsToday(fixedEvents, profile.currentDate).filter(
    (event) => event.kind === 'birthday',
  );

  // One grid, each card rendered once; the DOM order is the phone order. From `lg` the Hoje
  // card takes two columns and the birthday, reminders and shops sit in the third.
  return (
    <div className="space-y-8">
      <h1 className="sr-only">{t('title')}</h1>
      <DayAlerts alerts={alerts} season={profile.currentDate.season} />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3 lg:grid-rows-[auto_1fr]">
        {birthdays.length > 0 && (
          <div className="space-y-8 lg:col-start-3 lg:row-start-1">
            {birthdays.map((event) => (
              <BirthdayToday key={event.id} event={event} />
            ))}
          </div>
        )}
        <div className="lg:col-span-2 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {guest ? (
            <SignInPrompt />
          ) : (
            <TodayList
              plantings={me.data.plantings}
              plantables={plantables.data}
              names={names}
              today={profile.currentDate}
              profile={profile}
              machines={playerMachines}
              machineCatalog={machineCatalog}
              machineCatalogStatus={machineCatalogStatus(machines)}
              events={fixedEvents}
              eventsStatus={machineCatalogStatus(events)}
              onAddPlanting={openDrawer}
              onAddMachine={() => setMachineDrawerOpen(true)}
            />
          )}
        </div>
        <div
          className={clsx(
            'space-y-8 lg:col-start-3',
            birthdays.length > 0
              ? 'lg:row-start-2'
              : 'lg:row-span-2 lg:row-start-1',
          )}
        >
          <TodayReminders
            reminders={reminders.data ?? []}
            events={fixedEvents}
            today={profile.currentDate}
            status={machineCatalogStatus(reminders)}
          />
          <OpenShops
            shops={shops.data ?? []}
            today={profile.currentDate}
            events={fixedEvents}
            progress={{
              communityCenterRestored: profile.communityCenterRestored,
              keyToTown: profile.keyToTown,
              boatRepaired: profile.boatRepaired,
              rainToday: profile.rainToday,
            }}
            status={machineCatalogStatus(shops)}
            eventsStatus={machineCatalogStatus(events)}
          />
        </div>
        <div className="lg:col-span-3">
          {events.isError ? (
            <p className="text-sm text-red-700 dark:text-red-400">
              {t('eventsError')}
            </p>
          ) : (
            <UpcomingDays
              events={fixedEvents}
              today={profile.currentDate}
              plantings={me.data.plantings}
              names={names}
              machines={playerMachines}
              machineCatalog={machineCatalog}
              machineCatalogStatus={machineCatalogStatus(machines)}
            />
          )}
        </div>
      </div>
      <HomeOnboarding
        me={me.data}
        onAddPlanting={guest ? undefined : openDrawer}
        onSignIn={guest ? session.signIn : undefined}
      />
      <PlantingDrawer
        open={drawerOpen}
        editing={null}
        profile={profile}
        onClose={() => setDrawerOpen(false)}
      />
      <MachineDrawer
        open={machineDrawerOpen}
        editing={null}
        profile={profile}
        onClose={() => setMachineDrawerOpen(false)}
      />
    </div>
  );
}
