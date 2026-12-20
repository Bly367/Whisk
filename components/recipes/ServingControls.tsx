import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { radius, spacing } from '@/constants/tokens';
import { scaleQuantityDisplay } from '@/features/recipes/scale';
import { ensureMinTouchTarget, hitSlop } from '@/theme/a11y';
import { useTheme } from '@/theme/ThemeProvider';

export type ServingStepperProps = {
  servings: number;
  onChange: (next: number) => void;
  baseServings: number | null;
  testID?: string;
};

export function ServingStepper({
  servings,
  onChange,
  baseServings,
  testID = 'serving-stepper',
}: ServingStepperProps) {
  const { colors } = useTheme();
  const base = baseServings && baseServings > 0 ? baseServings : servings;

  return (
    <View style={styles.wrap} testID={testID}>
      <Text variant="callout">Servings</Text>
      <View
        style={[
          styles.controls,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            ...colors.elevation.soft,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Decrease servings"
          hitSlop={hitSlop}
          onPress={() => onChange(Math.max(1, servings - 1))}
          testID={`${testID}-dec`}
          style={(state) =>
            ensureMinTouchTarget({
              ...styles.step,
              backgroundColor: colors.sunken,
              borderColor: colors.border,
              opacity: state.pressed ? 0.85 : 1,
            })
          }
        >
          <Text variant="headline">−</Text>
        </Pressable>
        <Text variant="headline" style={styles.value} accessibilityLabel={`${servings} servings`}>
          {servings}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Increase servings"
          hitSlop={hitSlop}
          onPress={() => onChange(servings + 1)}
          testID={`${testID}-inc`}
          style={(state) =>
            ensureMinTouchTarget({
              ...styles.step,
              backgroundColor: colors.brand.yolkSoft,
              borderColor: colors.brand.yolk,
              opacity: state.pressed ? 0.85 : 1,
            })
          }
        >
          <Text variant="headline">+</Text>
        </Pressable>
      </View>
      {base !== servings ? (
        <Text variant="caption" tone="secondary">
          Original recipe: {base} servings
        </Text>
      ) : null}
    </View>
  );
}

export type IngredientLineProps = {
  name: string;
  quantity?: string | null;
  unit?: string | null;
  note?: string | null;
  baseServings: number | null;
  targetServings: number;
  testID?: string;
};

export function IngredientLine({
  name,
  quantity,
  unit,
  note,
  baseServings,
  targetServings,
  testID,
}: IngredientLineProps) {
  const { colors } = useTheme();
  const scaled = scaleQuantityDisplay(quantity, baseServings, targetServings);
  const displayUnit = unit?.trim() || null;

  const amount = [scaled.scaled, displayUnit].filter(Boolean).join(' ');

  return (
    <View style={[styles.ingredient, { borderColor: colors.border }]} testID={testID}>
      <View style={[styles.bullet, { backgroundColor: colors.brand.yolk }]} />
      <View style={styles.ingredientBody}>
        <Text variant="body">
          {amount ? (
            <Text variant="body" style={{ fontFamily: 'Nunito_600SemiBold' }}>
              {amount}{' '}
            </Text>
          ) : null}
          {name}
          {note ? ` (${note})` : ''}
        </Text>
        {scaled.isScaled && scaled.original ? (
          <Text
            variant="caption"
            tone="secondary"
            testID={testID ? `${testID}-original` : undefined}
          >
            Originally {scaled.original}
            {unit ? ` ${unit}` : ''}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    alignSelf: 'flex-start',
    padding: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  step: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    minWidth: 32,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  ingredient: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  bullet: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
    marginTop: 8,
  },
  ingredientBody: {
    flex: 1,
    gap: spacing.xs,
  },
});
