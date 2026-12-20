import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { radius, spacing } from '@/constants/tokens';
import type { RecipeListItem } from '@/data/contracts';
import { explainSearchMatch } from '@/features/recipes/matchReason';
import { ensureMinTouchTarget, hitSlop } from '@/theme/a11y';
import { useTheme } from '@/theme/ThemeProvider';

export type RecipeCardProps = {
  recipe: RecipeListItem;
  searchQuery?: string;
  pantryLabel?: string | null;
  onPress: () => void;
};

function totalTimeLabel(recipe: RecipeListItem): string | null {
  const total = (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0);
  if (!recipe.prepMinutes && !recipe.cookMinutes) return null;
  return `${total} min`;
}

export function RecipeCard({
  recipe,
  searchQuery = '',
  pantryLabel = null,
  onPress,
}: RecipeCardProps) {
  const { colors } = useTheme();
  const match = explainSearchMatch(recipe, searchQuery);
  const time = totalTimeLabel(recipe);
  const tags = recipe.tagNames.slice(0, 2);
  const hint = [match?.label, pantryLabel].filter(Boolean).join('. ') || undefined;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={recipe.title}
      accessibilityHint={hint}
      hitSlop={hitSlop}
      onPress={onPress}
      testID={`recipe-card-${recipe.id}`}
      style={(state) =>
        ensureMinTouchTarget({
          ...styles.card,
          backgroundColor: colors.card,
          borderColor: colors.border,
          opacity: state.pressed ? 0.94 : 1,
          transform: state.pressed ? [{ scale: 0.99 }] : undefined,
          ...colors.elevation.soft,
        })
      }
    >
      <View
        style={[styles.thumb, { backgroundColor: colors.brand.yolkSoft }]}
        accessible={false}
        testID={`recipe-card-image-${recipe.id}`}
      />
      <View style={styles.body}>
        <Text variant="title2" numberOfLines={2} style={styles.title}>
          {recipe.title}
        </Text>
        {recipe.status === 'draft' ? (
          <Text variant="caption" tone="warning">
            Draft
          </Text>
        ) : null}
        <View style={styles.meta}>
          {time ? (
            <View style={[styles.pill, { backgroundColor: colors.brand.yolkSoft }]}>
              <Text variant="caption">{time}</Text>
            </View>
          ) : null}
          {recipe.rating != null ? (
            <View style={[styles.pill, { backgroundColor: colors.sunken }]}>
              <Text variant="caption">★ {recipe.rating.toFixed(1)}</Text>
            </View>
          ) : null}
        </View>
        {tags.length ? (
          <Text variant="caption" tone="secondary" numberOfLines={1}>
            {tags.join(' · ')}
          </Text>
        ) : null}
        {match ? (
          <Text
            variant="caption"
            tone="info"
            testID={`recipe-match-${recipe.id}`}
            style={styles.match}
          >
            {match.label}
          </Text>
        ) : null}
        {pantryLabel ? (
          <Text
            variant="caption"
            tone="success"
            testID={`recipe-pantry-${recipe.id}`}
            style={styles.match}
          >
            {pantryLabel}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  thumb: {
    width: 88,
    height: 88,
    borderRadius: radius.thumb,
  },
  body: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    fontSize: 18,
    lineHeight: 24,
  },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  pill: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  match: {
    marginTop: spacing.xs,
  },
});
