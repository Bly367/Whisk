import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { radius, spacing } from '@/constants/tokens';
import { useTheme } from '@/theme/ThemeProvider';

export type SurfaceTone = 'card' | 'sunken' | 'elevated';
export type SurfaceElevation = 'none' | 'soft' | 'raised';

export type SurfaceProps = ViewProps & {
  children?: ReactNode;
  tone?: SurfaceTone;
  elevationLevel?: SurfaceElevation;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Surface({
  children,
  tone = 'card',
  elevationLevel = 'soft',
  padded = false,
  style,
  ...rest
}: SurfaceProps) {
  const { colors } = useTheme();
  const backgroundColor =
    tone === 'sunken' ? colors.sunken : tone === 'elevated' ? colors.elevated : colors.card;
  const shadow = colors.elevation[elevationLevel === 'none' ? 'none' : elevationLevel];

  return (
    <View
      style={[
        styles.base,
        {
          backgroundColor,
          borderColor: colors.border,
          ...(padded ? styles.padded : null),
          ...shadow,
        },
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.card,
  },
  padded: {
    padding: spacing.lg,
  },
});
