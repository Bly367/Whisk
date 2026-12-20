import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { radius, spacing } from '@/constants/tokens';
import { useTheme } from '@/theme/ThemeProvider';

export type EmptyLibraryProps = {
  onAdd: () => void;
};

export function EmptyLibrary({ onAdd }: EmptyLibraryProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.wrap} testID="recipes-empty">
      <View
        accessible={false}
        importantForAccessibility="no"
        style={[
          styles.chick,
          {
            backgroundColor: colors.brand.chick,
            borderColor: colors.border,
            ...colors.elevation.soft,
          },
        ]}
      >
        <View style={[styles.eye, { backgroundColor: colors.textPrimary }]} />
        <View style={[styles.eye, styles.eyeRight, { backgroundColor: colors.textPrimary }]} />
        <View style={[styles.beak, { backgroundColor: colors.brand.yolkPressed }]} />
      </View>
      <Text variant="title1">No recipes yet</Text>
      <Text variant="body" tone="secondary" style={styles.body}>
        Save your first recipe and it’ll show up here, ready to search, plan, and cook.
      </Text>
      <Button
        label="Add your first recipe"
        onPress={onAdd}
        testID="recipes-empty-cta"
        style={styles.cta}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
  },
  chick: {
    width: 72,
    height: 72,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing.sm,
    position: 'relative',
  },
  eye: {
    position: 'absolute',
    width: 7,
    height: 7,
    borderRadius: radius.pill,
    top: 24,
    left: 20,
  },
  eyeRight: {
    left: 44,
  },
  beak: {
    position: 'absolute',
    width: 14,
    height: 9,
    borderRadius: 3,
    top: 38,
    left: 29,
  },
  body: {
    maxWidth: 320,
  },
  cta: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
  },
});
