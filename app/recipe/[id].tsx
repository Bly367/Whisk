import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { IngredientLine, ServingStepper } from '@/components/recipes/ServingControls';
import { Button } from '@/components/ui/Button';
import { Chip, ChipRow } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { radius, spacing } from '@/constants/tokens';
import { getRepositories } from '@/data';
import type { UnitSystem } from '@/features/recipes/scale';
import { isUnitSystemAvailable } from '@/features/recipes/scale';
import { useUnitPreferenceStore } from '@/features/recipes/unitPreferenceStore';
import { useTheme } from '@/theme/ThemeProvider';
import { useAutoImportStore } from '@/import/autoImportStore';

const UNIT_OPTIONS: { value: UnitSystem; label: string }[] = [
  { value: 'original', label: 'As written' },
  { value: 'metric', label: 'Metric' },
  { value: 'imperial', label: 'Imperial' },
];

const UNIT_UNAVAILABLE_HINT =
  'Unit conversion coming later — amounts stay as written so they stay accurate.';

export default function RecipeDetailScreen() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const recipe = useMemo(() => (id ? getRepositories().recipes.getById(id) : null), [id]);
  const tags = useMemo(() => getRepositories().tags.list(), []);
  const system = useUnitPreferenceStore((s) => s.system);
  const setSystem = useUnitPreferenceStore((s) => s.setSystem);
  const autoImport = useAutoImportStore((s) => (id && s.last?.recipeId === id ? s.last : null));

  const baseServings = recipe?.servings && recipe.servings > 0 ? recipe.servings : 1;
  const [servings, setServings] = useState(baseServings);

  if (!recipe) {
    return (
      <View style={[styles.missing, { backgroundColor: colors.canvas }]} testID="recipe-missing">
        <Text variant="title2">Recipe not found</Text>
        <Button label="Back to library" onPress={() => router.replace('/recipes')} />
      </View>
    );
  }

  const tagNames = recipe.tagIds
    .map((tagId) => tags.find((t) => t.id === tagId)?.name)
    .filter((n): n is string => !!n);
  const total = (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0) || null;

  return (
    <>
      <Stack.Screen
        options={{
          title: recipe.title,
          headerStyle: { backgroundColor: colors.canvas },
          headerTintColor: colors.textPrimary,
          headerShadowVisible: false,
          headerRight: () => (
            <Pressable
              onPress={() => router.push(`/recipe/edit/${recipe.id}`)}
              accessibilityRole="button"
              accessibilityLabel="Edit recipe"
              testID="recipe-edit-link"
              style={{ paddingHorizontal: spacing.md, minHeight: 44, justifyContent: 'center' }}
            >
              <Text variant="callout" tone="info">
                Edit
              </Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView
        testID="screen-recipe-detail"
        contentContainerStyle={[styles.content, { backgroundColor: colors.canvas }]}
        style={{ flex: 1, backgroundColor: colors.canvas }}
      >
        <View
          style={[
            styles.hero,
            {
              backgroundColor: colors.brand.yolkSoft,
              borderColor: colors.border,
              ...colors.elevation.soft,
            },
          ]}
          accessible={false}
          testID="recipe-detail-hero"
        />
        <Text variant="display" style={styles.title}>
          {recipe.title}
        </Text>

        <View style={styles.metaPills}>
          {total != null ? (
            <View style={[styles.metaPill, { backgroundColor: colors.brand.yolkSoft }]}>
              <Text variant="caption" style={styles.metaPillText}>
                {total} min
              </Text>
            </View>
          ) : null}
          {recipe.servings != null && recipe.servings > 0 ? (
            <View style={[styles.metaPill, { backgroundColor: colors.sunken }]}>
              <Text variant="caption" style={styles.metaPillText}>
                {recipe.servings} servings
              </Text>
            </View>
          ) : null}
          {tagNames.slice(0, 2).map((tag) => (
            <View key={tag} style={[styles.metaPill, { backgroundColor: colors.sunken }]}>
              <Text variant="caption" style={styles.metaPillText}>
                {tag}
              </Text>
            </View>
          ))}
        </View>

        {recipe.status === 'draft' ? (
          <Text variant="caption" tone="warning">
            Draft — still saving locally
          </Text>
        ) : null}

        {autoImport ? (
          <View
            style={[
              styles.autoImportBanner,
              {
                borderColor: autoImport.lowConfidence ? colors.warning : colors.border,
                backgroundColor: colors.brand.yolkSoft,
              },
            ]}
          >
            <Text variant="callout">
              Imported automatically from {autoImport.source}. Check it.
            </Text>
            {autoImport.hints?.includes('ig_save_reel') ? (
              <Text variant="caption" tone="secondary">
                Save the reel, then share it from Photos to import from its audio
              </Text>
            ) : null}
            <Button
              label="Undo"
              onPress={() => {
                getRepositories().recipes.softDelete(recipe.id);
                useAutoImportStore.getState().clear();
                router.replace('/(tabs)/recipes');
              }}
            />
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Start cooking"
          accessibilityHint="Open cook mode with large steps"
          onPress={() => router.push(`/cook/${recipe.id}`)}
          testID="start-cooking"
          style={({ pressed }) => [
            styles.startCookingBtn,
            {
              backgroundColor: pressed ? colors.brand.yolkPressed : colors.brand.yolk,
              transform: pressed ? [{ scale: 0.98 }] : undefined,
              ...colors.elevation.yolkGlow,
            },
          ]}
        >
          <Text variant="headline" style={{ color: colors.textOnYolk, fontWeight: '700' }}>
            Start cooking
          </Text>
        </Pressable>

        <ServingStepper servings={servings} onChange={setServings} baseServings={recipe.servings} />

        <View style={styles.unitBlock}>
          <Text variant="callout">Units</Text>
          <ChipRow>
            {UNIT_OPTIONS.map((option) => {
              const available = isUnitSystemAvailable(option.value);
              return (
                <Chip
                  key={option.value}
                  label={option.label}
                  selected={system === option.value}
                  disabled={!available}
                  onPress={available ? () => setSystem(option.value) : undefined}
                  accessibilityHint={available ? undefined : UNIT_UNAVAILABLE_HINT}
                  testID={`unit-${option.value}`}
                />
              );
            })}
          </ChipRow>
          <Text variant="caption" tone="secondary">
            Metric and Imperial conversion isn’t ready yet. Amounts stay as written.
          </Text>
        </View>

        <Text variant="title2">Ingredients</Text>
        <View
          testID="ingredient-list"
          style={[
            styles.sectionCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              ...colors.elevation.soft,
            },
          ]}
        >
          {recipe.ingredients.map((ing) => (
            <IngredientLine
              key={ing.id}
              name={ing.name}
              quantity={ing.quantity}
              unit={ing.unit}
              note={ing.note}
              baseServings={recipe.servings}
              targetServings={servings}
              testID={`ingredient-${ing.id}`}
            />
          ))}
        </View>

        <Text variant="title2">Steps</Text>
        {recipe.instructions
          .slice()
          .sort((a, b) => a.position - b.position)
          .map((step, index) => (
            <View
              key={step.id}
              style={[
                styles.step,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  ...colors.elevation.soft,
                },
              ]}
            >
              <View style={[styles.stepBadge, { backgroundColor: colors.brand.yolk }]}>
                <Text variant="caption" style={{ color: colors.textOnYolk, fontWeight: '700' }}>
                  {index + 1}
                </Text>
              </View>
              <View style={styles.stepBody}>
                <Text variant="callout" tone="secondary">
                  Step {index + 1}
                </Text>
                <Text variant="body">{step.text}</Text>
              </View>
            </View>
          ))}

        {recipe.notes ? (
          <>
            <Text variant="title2">Notes</Text>
            <View
              style={[
                styles.notesCard,
                {
                  backgroundColor: colors.sunken,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text variant="body" tone="secondary">
                {recipe.notes}
              </Text>
            </View>
          </>
        ) : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg + 2,
    gap: spacing.lg,
    paddingBottom: spacing.xxl + spacing.xl,
  },
  hero: {
    height: 200,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  title: {
    marginTop: spacing.xs,
  },
  metaPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  metaPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  metaPillText: {
    fontFamily: 'Nunito_600SemiBold',
  },
  startCookingBtn: {
    minHeight: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.lg,
  },
  autoImportBanner: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.control,
    borderWidth: StyleSheet.hairlineWidth,
  },
  unitBlock: {
    gap: spacing.sm,
  },
  sectionCard: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  step: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  stepBadge: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  stepBody: {
    flex: 1,
    gap: spacing.xs,
  },
  notesCard: {
    padding: spacing.lg,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  missing: {
    flex: 1,
    padding: spacing.lg,
    gap: spacing.lg,
    justifyContent: 'center',
  },
});
