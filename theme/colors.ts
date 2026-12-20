import { brand, darkPalette, elevation, lightPalette } from '@/constants/tokens';

export type ColorSchemeName = 'light' | 'dark';

export type ElevationStyle = {
  shadowColor: string;
  shadowOffset: { width: number; height: number };
  shadowOpacity: number;
  shadowRadius: number;
  elevation: number;
};

export type ThemeElevation = {
  none: ElevationStyle;
  soft: ElevationStyle;
  raised: ElevationStyle;
  yolkGlow: ElevationStyle;
};

export type ThemeColors = {
  brand: {
    yolk: string;
    yolkPressed: string;
    yolkSoft: string;
    yolkMuted: string;
    chick: string;
  };
  canvas: string;
  card: string;
  sunken: string;
  elevated: string;
  textPrimary: string;
  textSecondary: string;
  textOnYolk: string;
  border: string;
  success: string;
  warning: string;
  error: string;
  info: string;
  tabInactive: string;
  tabBar: string;
  overlay: string;
  hairline: string;
  elevation: ThemeElevation;
};

export function getThemeColors(scheme: ColorSchemeName): ThemeColors {
  const palette = scheme === 'dark' ? darkPalette : lightPalette;
  const yolk = scheme === 'dark' ? brand.yolkMuted : brand.yolk;

  return {
    brand: {
      yolk,
      yolkPressed: brand.yolkPressed,
      yolkSoft: scheme === 'dark' ? brand.yolkSoftDark : brand.yolkSoft,
      yolkMuted: brand.yolkMuted,
      chick: brand.chick,
    },
    canvas: palette.surface.canvas,
    card: palette.surface.card,
    sunken: palette.surface.sunken,
    elevated: palette.surface.elevated,
    textPrimary: palette.text.primary,
    textSecondary: palette.text.secondary,
    textOnYolk: lightPalette.text.primary,
    border: palette.border.subtle,
    success: palette.semantic.success,
    warning: palette.semantic.warning,
    error: palette.semantic.error,
    info: palette.semantic.info,
    tabInactive: palette.text.secondary,
    tabBar: palette.surface.elevated,
    overlay: scheme === 'dark' ? 'rgba(0,0,0,0.55)' : 'rgba(30,26,23,0.4)',
    hairline: palette.border.subtle,
    elevation: {
      ...elevation,
      soft: {
        ...elevation.soft,
        shadowOpacity: scheme === 'dark' ? 0.35 : elevation.soft.shadowOpacity,
        shadowColor: scheme === 'dark' ? '#000000' : elevation.soft.shadowColor,
      },
      raised: {
        ...elevation.raised,
        shadowOpacity: scheme === 'dark' ? 0.4 : elevation.raised.shadowOpacity,
        shadowColor: scheme === 'dark' ? '#000000' : elevation.raised.shadowColor,
      },
    },
  };
}
