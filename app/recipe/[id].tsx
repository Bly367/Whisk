import * as ImagePicker from 'expo-image-picker';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { pickRecipePhotoSource, RecipePhoto } from '@/components/recipes/RecipePhoto';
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
import { cacheRecipeImage } from '@/import/images';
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
  const [recipeVersion, setRecipeVersion] = useState(0);
  const recipe = useMemo(() => {
    void recipeVersion;
    return id ? getRepositories().recipes.getById(id) : null;
  }, [id, recipeVersion]);
  const tags = useMemo(() => getRepositories().tags.list(), []);
  const system = useUnitPreferenceStore((s) => s.system);
  const setSystem = useUnitPreferenceStore((s) => s.setSystem);
  const autoImport = useAutoImportStore((s) => (id && s.last?.recipeId === id ? s.last : null));

  const baseServings = recipe?.servings && recipe.servings > 0 ? recipe.servings : 1;
  const [servings, setServings] = useState(baseServings);

  const applyPickedUri = async (pickedUri: string) => {
    if (!recipe) return;
    const cached = await cacheRecipeImage(pickedUri);
    getRepositories().recipes.update(recipe.id, { imageUri: cached });
    setRecipeVersion((value) => value + 1);
  };

  const handlePickPhoto = () => {
    if (!recipe) return;
    pickRecipePhotoSource({
      library: () => {
        void (async () => {
          const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (!permission.granted) return;
          const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.9,
          });
          if (!result.canceled && result.assets[0]?.uri) {
            await applyPickedUri(result.assets[0].uri);
          }
        })();
      },
      camera: () => {
        void (async () => {
          const permission = await ImagePicker.requestCameraPermissionsAsync();
          if (!permission.granted) return;
          const result = await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            quality: 0.9,
          });
          if (!result.canceled && result.assets[0]?.uri) {
            await applyPickedUri(result.assets[0].uri);
          }
        })();
      },
    });
  };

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
        <RecipePhoto
          uri={recipe.imageUri}
          variant="hero"
          title={recipe.title}
          overlayTitle={false}
          editable
          onPickPhoto={handlePickPhoto}
          testID="recipe-detail-photo"
        />
        <Text variant="title1">{recipe.title}</Text>

        <View style={styles.metaPills}>
          {total != null ? (
            <View style={[styles.metaPill, { backgroundColor: colors.brand.yolkSoft }]}>
              <Text variant="callout" style={{ fontSize: 14 }}>
                🕐 {total} min
              </Text>
            </View>
          ) : null}
          {recipe.servings != null && recipe.servings > 0 ? (
            <View style={[styles.metaPill, { backgroundColor: colors.brand.yolkSoft }]}>
              <Text variant="callout" style={{ fontSize: 14 }}>
                👥 {recipe.servings} servings
              </Text>
            </View>
          ) : null}
          <View style={[styles.metaPill, { backgroundColor: colors.brand.yolkSoft }]}>
            <Text variant="callout" style={{ fontSize: 14 }}>
              ⭐ Easy
            </Text>
          </View>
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

        {tagNames.length ? (
          <Text variant="caption" tone="secondary">
            {tagNames.join(' · ')}
          </Text>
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
              backgroundColor: colors.brand.yolk,
              opacity: pressed ? 0.9 : 1,
            },
          ]}
        >
          <Text variant="title2" style={{ color: colors.textOnYolk }}>
            👨‍🍳 Start cooking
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
        <View testID="ingredient-list">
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
            <View key={step.id} style={[styles.step, { borderColor: colors.border }]}>
              <Text variant="callout">Step {index + 1}</Text>
              <Text variant="body">{step.text}</Text>
            </View>
          ))}

        {recipe.notes ? (
          <>
            <Text variant="title2">Notes</Text>
            <Text variant="body" tone="secondary">
              {recipe.notes}
            </Text>
          </>
        ) : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  metaPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  metaPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.chip,
  },
  startCookingBtn: {
    minHeight: 60,
    borderRadius: radius.card,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6,
  },
  autoImportBanner: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.control,
    borderWidth: 1,
  },
  unitBlock: {
    gap: spacing.sm,
  },
  step: {
    gap: spacing.xs,
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  missing: {
    flex: 1,
    padding: spacing.lg,
    gap: spacing.lg,
    justifyContent: 'center',
  },
});
