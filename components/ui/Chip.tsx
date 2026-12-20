import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { radius, spacing } from '@/constants/tokens';
import { ensureMinTouchTarget, hitSlop } from '@/theme/a11y';
import { useTheme } from '@/theme/ThemeProvider';

export type ChipProps = {
  label: string;
  selected?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  testID?: string;
  accessibilityHint?: string;
};

export function Chip({
  label,
  selected = false,
  disabled = false,
  onPress,
  testID,
  accessibilityHint,
}: ChipProps) {
  const { colors } = useTheme();
  const isDisabled = disabled || !onPress;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled: isDisabled }}
      accessibilityHint={accessibilityHint}
      hitSlop={hitSlop}
      disabled={isDisabled}
      onPress={onPress}
      testID={testID}
      style={(state) =>
        ensureMinTouchTarget({
          ...styles.chip,
          backgroundColor: selected ? colors.brand.yolkSoft : colors.sunken,
          borderColor: selected ? colors.brand.yolk : colors.border,
          opacity: isDisabled ? 0.45 : state.pressed ? 0.85 : 1,
          transform: state.pressed ? [{ scale: 0.97 }] : undefined,
        })
      }
    >
      <Text
        variant="caption"
        style={{
          color: colors.textPrimary,
          fontFamily: 'Nunito_600SemiBold',
          fontWeight: '600',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.chip,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 40,
  },
});
