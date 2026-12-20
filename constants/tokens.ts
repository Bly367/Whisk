export const brand = {
  yolk: '#F7B928',
  yolkPressed: '#D89400',
  yolkSoft: '#FFF1C2',
  yolkSoftDark: '#3A3010',
  yolkMuted: '#E5A820',
  chick: '#FFD968',
} as const;

export const lightPalette = {
  surface: {
    canvas: '#F6E9DE',
    card: '#FFFFFF',
    sunken: '#FBF1EA',
    elevated: '#FFFFFF',
  },
  text: {
    primary: '#1E1A17',
    secondary: '#8A817A',
    inverse: '#FFFDF8',
  },
  border: {
    subtle: '#EDE3DA',
  },
  semantic: {
    success: '#247A4B',
    warning: '#A85F00',
    error: '#B42318',
    info: '#3567A8',
  },
} as const;

export const darkPalette = {
  surface: {
    canvas: '#1C1914',
    card: '#2A251F',
    sunken: '#332E26',
    elevated: '#322C24',
  },
  text: {
    primary: '#F8F4EA',
    secondary: '#B5AA9A',
    inverse: '#1E1A17',
  },
  border: {
    subtle: '#3F3830',
  },
  semantic: {
    success: '#3D9B64',
    warning: '#D4891A',
    error: '#E0554A',
    info: '#5B8FD4',
  },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  control: 14,
  card: 20,
  chip: 999,
  pill: 999,
  thumb: 16,
} as const;

export const touchTarget = {
  min: 48,
  ios: 44,
  android: 48,
} as const;

export const typography = {
  display: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '700' as const,
    fontFamily: 'Fraunces_700Bold',
    letterSpacing: -0.4,
  },
  title1: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700' as const,
    fontFamily: 'Fraunces_700Bold',
    letterSpacing: -0.3,
  },
  title2: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '600' as const,
    fontFamily: 'Fraunces_600SemiBold',
    letterSpacing: -0.2,
  },
  headline: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '600' as const,
    fontFamily: 'Nunito_600SemiBold',
  },
  body: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '400' as const,
    fontFamily: 'Nunito_400Regular',
  },
  callout: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600' as const,
    fontFamily: 'Nunito_600SemiBold',
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400' as const,
    fontFamily: 'Nunito_400Regular',
  },
} as const;

export const elevation = {
  none: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  soft: {
    shadowColor: '#241F18',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },
  raised: {
    shadowColor: '#241F18',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
  },
  yolkGlow: {
    shadowColor: '#F7B928',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 14,
    elevation: 5,
  },
} as const;

export const motion = {
  fast: 150,
  normal: 200,
  slow: 250,
} as const;
