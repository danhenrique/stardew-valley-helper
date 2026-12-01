import { UserCircleIcon } from '@heroicons/react/24/outline';
import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import { useSession } from '../hooks/useSession';
import { CARD } from './styles';

// Adapted from Tailwind Plus application-ui-v4/react/feedback/empty-states/01-simple.jsx
// (Heroicon instead of the inline SVG, green action).

/** Tells a guest what an account adds, with the sign-in button. */
export const SignInPrompt = () => {
  const t = useTranslations('auth');
  const { signIn } = useSession();
  return (
    <section className={CARD}>
      <div className="py-6 text-center">
        <UserCircleIcon
          aria-hidden="true"
          className="mx-auto size-12 text-gray-400 dark:text-gray-500"
        />
        <h2 className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
          {t('promptTitle')}
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-gray-500 dark:text-gray-400">
          {t('promptText')}
        </p>
        <div className="mt-6">
          <button
            type="button"
            onClick={signIn}
            className="inline-flex items-center rounded-md bg-green-600 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-green-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600 dark:bg-green-500 dark:shadow-none dark:hover:bg-green-400"
          >
            {t('signIn')}
          </button>
        </div>
      </div>
    </section>
  );
};

/**
 * A page that needs an account: guests get its title and the invitation, and the page itself
 * (with its `/me` queries) is never rendered for them.
 */
export const RequireSignIn = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => {
  const { status } = useSession();
  if (status !== 'guest') return children;
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
        {title}
      </h1>
      <SignInPrompt />
    </div>
  );
};
