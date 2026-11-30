import { useLocale, useTranslations } from 'use-intl';
import type {
  GameEntityOut,
  IngredientOut,
} from '../../generated/stardew-valley-api/types.gen';
import { useGameNames } from '../../hooks/useGameNames';
import {
  useBundles,
  useGameEntities,
  useMuseum,
  useRecipes,
} from '../../hooks/useProgress';
import {
  type Locale,
  type LocalizedText,
  localizedText,
} from '../../lib/locale';
import type { BundleMode } from '../../lib/progress';
import { SkeletonList } from '../Skeleton';
import { BundlesTab } from './BundlesTab';
import { Checklist, type ChecklistItem } from './Checklist';

export type TabProps = {
  done: ReadonlySet<string>;
  hideDone: boolean;
  onToggle: (id: string, checked: boolean) => void;
};

const Loading = () => {
  const t = useTranslations('progress');
  return <SkeletonList label={t('loading')} rows={8} />;
};

const LoadError = ({ children }: { children: string }) => (
  <p className="text-sm text-red-700 dark:text-red-400">{children}</p>
);

export const BundlesPanel = ({
  mode,
  onModeChange,
  ...props
}: TabProps & {
  mode: BundleMode;
  onModeChange: (mode: BundleMode) => void;
}) => {
  const t = useTranslations('progress.bundles');
  const bundles = useBundles();
  if (bundles.isPending) return <Loading />;
  if (bundles.isError || !bundles.data)
    return <LoadError>{t('loadError')}</LoadError>;
  return (
    <BundlesTab
      bundles={bundles.data}
      mode={mode}
      onModeChange={onModeChange}
      {...props}
    />
  );
};

export const MuseumPanel = (props: TabProps) => {
  const t = useTranslations('progress');
  const { nameOf } = useGameNames();
  const museum = useMuseum();
  if (museum.isPending) return <Loading />;
  if (museum.isError || !museum.data)
    return <LoadError>{t('museum.loadError')}</LoadError>;
  const items = (ids: string[]): ChecklistItem[] =>
    ids.map((id) => ({ id, name: nameOf(id) }));
  return (
    <Checklist
      title={t('tabs.museum')}
      groups={[
        {
          id: 'artifacts',
          title: t('museum.artifacts'),
          items: items(museum.data.artifacts),
        },
        {
          id: 'minerals',
          title: t('museum.minerals'),
          items: items(museum.data.minerals),
        },
      ]}
      {...props}
    />
  );
};

/** "Wood ×50 · Any Fish · Any of: Spring Seeds, Summer Seeds ×2". */
const useIngredientText = () => {
  const t = useTranslations('progress.recipes');
  const { nameOf } = useGameNames();
  return (ingredients: IngredientOut[]): string =>
    ingredients
      .map((entry) => {
        const name = entry.item
          ? nameOf(entry.item)
          : entry.category
            ? t('anyCategory', { name: nameOf(entry.category) })
            : t('anyOf', { names: (entry.anyOf ?? []).map(nameOf).join(', ') });
        const qty = entry.qty ?? 1;
        return qty > 1 ? `${name} ×${qty}` : name;
      })
      .join(' · ');
};

export const RecipesPanel = ({
  kind,
  ...props
}: TabProps & { kind: 'cooking' | 'crafting' }) => {
  const t = useTranslations('progress');
  const { nameOf } = useGameNames();
  const ingredientText = useIngredientText();
  const recipes = useRecipes(kind);
  if (recipes.isPending) return <Loading />;
  if (recipes.isError || !recipes.data)
    return <LoadError>{t('recipes.loadError')}</LoadError>;
  return (
    <Checklist
      title={t(`tabs.${kind}`)}
      groups={[
        {
          id: kind,
          items: recipes.data.map((recipe) => ({
            id: recipe.id,
            name: nameOf(recipe.id),
            detail: ingredientText(recipe.ingredients ?? []),
          })),
        },
      ]}
      {...props}
    />
  );
};

const entityName = (entity: GameEntityOut, locale: Locale): string =>
  localizedText(entity.name, locale) ?? entity.id;

export const MonstersPanel = (props: TabProps) => {
  const t = useTranslations('progress');
  const locale = useLocale() as Locale;
  const { nameOf } = useGameNames();
  const goals = useGameEntities('monster-goals');
  if (goals.isPending) return <Loading />;
  if (goals.isError || !goals.data)
    return <LoadError>{t('monsters.loadError')}</LoadError>;
  return (
    <Checklist
      title={t('tabs.monsters')}
      groups={[
        {
          id: 'monsters',
          items: [...goals.data]
            .sort((a, b) =>
              entityName(a, locale).localeCompare(
                entityName(b, locale),
                locale,
              ),
            )
            .map((goal) => {
              const kills = goal.attributes?.['killsRequired'];
              const reward = goal.attributes?.['reward'];
              return {
                id: goal.id,
                iconId: typeof reward === 'string' ? reward : goal.id,
                name: entityName(goal, locale),
                detail: [
                  ...(typeof kills === 'number'
                    ? [t('monsters.kills', { count: kills })]
                    : []),
                  ...(typeof reward === 'string'
                    ? [t('monsters.reward', { name: nameOf(reward) })]
                    : []),
                ].join(' · '),
              };
            }),
        },
      ]}
      {...props}
    />
  );
};

const orderOf = (entity: GameEntityOut): number => {
  const order = entity.attributes?.['order'];
  return typeof order === 'number' ? order : Number.MAX_SAFE_INTEGER;
};

export const AchievementsPanel = (props: TabProps) => {
  const t = useTranslations('progress');
  const locale = useLocale() as Locale;
  const achievements = useGameEntities('achievements');
  if (achievements.isPending) return <Loading />;
  if (achievements.isError || !achievements.data)
    return <LoadError>{t('achievements.loadError')}</LoadError>;
  return (
    <Checklist
      title={t('tabs.achievements')}
      groups={[
        {
          id: 'achievements',
          items: [...achievements.data]
            .sort((a, b) => orderOf(a) - orderOf(b))
            .map((achievement) => ({
              id: achievement.id,
              name: entityName(achievement, locale),
              detail:
                localizedText(
                  achievement.attributes?.['description'] as LocalizedText,
                  locale,
                ) ?? undefined,
            })),
        },
      ]}
      {...props}
    />
  );
};
