import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Alert,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Text } from '@/components/ui/Text';
import { radius, spacing } from '@/constants/tokens';
import { ensureMinTouchTarget, hitSlop } from '@/theme/a11y';
import { useTheme } from '@/theme/ThemeProvider';

export type RecipePhotoVariant = 'hero' | 'card' | 'thumb' | 'preview';

export type RecipePhotoProps = {
  uri: string | null | undefined;
  variant?: RecipePhotoVariant;
  title?: string | null;
  overlayTitle?: boolean;
  editable?: boolean;
  onPickPhoto?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

const VARIANT_STYLE: Record<
  RecipePhotoVariant,
  { height?: number; width?: number; aspectRatio?: number; radius: number }
> = {
  hero: { aspectRatio: 16 / 10, radius: radius.card },
  preview: { aspectRatio: 16 / 10, radius: radius.card },
  card: { width: 64, height: 64, radius: radius.control },
  thumb: { width: 44, height: 44, radius: radius.control },
};

function ChickPlaceholder({ testID }: { testID?: string }) {
  const { colors } = useTheme();
  return (
    <View
      testID={testID}
      style={[styles.placeholder, { backgroundColor: colors.brand.yolkSoft }]}
      accessible={false}
      importantForAccessibility="no"
    >
      <View
        style={[
          styles.chick,
          {
            backgroundColor: colors.brand.chick,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={[styles.eye, { backgroundColor: colors.textPrimary }]} />
        <View style={[styles.eye, styles.eyeRight, { backgroundColor: colors.textPrimary }]} />
        <View style={[styles.beak, { backgroundColor: colors.brand.yolkPressed }]} />
      </View>
    </View>
  );
}

function WarmShimmer({ active }: { active: boolean }) {
  const { colors, scheme } = useTheme();
  const [progress] = useState(() => new Animated.Value(0));
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReduceMotion(enabled);
    });
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setReduceMotion);
    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  useEffect(() => {
    if (!active || reduceMotion) {
      progress.stopAnimation();
      progress.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(progress, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(progress, {
          toValue: 0,
          duration: 900,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, reduceMotion, progress]);

  if (!active) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: scheme === 'dark' ? colors.brand.yolkMuted : colors.brand.yolkSoft,
          opacity: progress.interpolate({
            inputRange: [0, 1],
            outputRange: [0.2, 0.45],
          }),
        },
      ]}
      testID="photo-shimmer"
    />
  );
}

export function RecipePhoto({
  uri,
  variant = 'card',
  title,
  overlayTitle,
  editable = false,
  onPickPhoto,
  style,
  testID = 'recipe-photo',
}: RecipePhotoProps) {
  const { colors, scheme } = useTheme();
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [fade] = useState(() => new Animated.Value(0));
  const dims = VARIANT_STYLE[variant];
  const hasUri = Boolean(uri?.trim());
  const showImage = hasUri && status !== 'error';
  const showOverlayTitle =
    overlayTitle ?? (Boolean(title) && variant === 'preview');
  const showScrims = variant === 'hero' || variant === 'preview';

  useEffect(() => {
    setStatus(hasUri ? 'loading' : 'error');
    fade.setValue(0);
  }, [uri, hasUri, fade]);

  useEffect(() => {
    if (status !== 'loaded') return;
    Animated.timing(fade, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [status, fade]);

  const markLoaded = () => setStatus((current) => (current === 'error' ? current : 'loaded'));

  const frameStyle = [
    styles.frame,
    {
      borderRadius: dims.radius,
      backgroundColor: colors.brand.yolkSoft,
      borderColor: colors.border,
      width: dims.width,
      height: dims.height,
      aspectRatio: dims.aspectRatio,
      alignSelf: variant === 'card' || variant === 'thumb' ? ('flex-start' as const) : undefined,
    },
    style,
  ];

  const pickLabel = hasUri && status !== 'error' ? 'Replace photo' : 'Add photo';
  const topScrim =
    scheme === 'dark'
      ? (['rgba(23,21,16,0.55)', 'rgba(23,21,16,0)'] as const)
      : (['rgba(36,31,24,0.35)', 'rgba(36,31,24,0)'] as const);
  const bottomScrim =
    scheme === 'dark'
      ? (['rgba(23,21,16,0)', 'rgba(23,21,16,0.65)'] as const)
      : (['rgba(36,31,24,0)', 'rgba(36,31,24,0.55)'] as const);

  return (
    <View style={frameStyle} testID={testID}>
      {showImage ? (
        <>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
            <Image
              testID={`${testID}-image`}
              source={{ uri: uri! }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              transition={180}
              onLoad={markLoaded}
              onLoadEnd={markLoaded}
              onError={() => setStatus('error')}
              accessibilityLabel={title ? `Photo of ${title}` : 'Recipe photo'}
            />
          </Animated.View>
          <WarmShimmer active={status === 'loading'} />
          {showScrims ? (
            <>
              <LinearGradient
                colors={[...topScrim]}
                style={styles.scrimTop}
                pointerEvents="none"
                testID={`${testID}-scrim`}
              />
              <LinearGradient
                colors={[...bottomScrim]}
                style={styles.scrimBottom}
                pointerEvents="none"
              />
            </>
          ) : null}
          {showOverlayTitle ? (
            <View style={styles.titleWrap} pointerEvents="none">
              <Text variant="headline" style={styles.titleOnPhoto} numberOfLines={2}>
                {title}
              </Text>
            </View>
          ) : null}
        </>
      ) : (
        <ChickPlaceholder testID={`${testID}-placeholder`} />
      )}

      {editable && onPickPhoto ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={pickLabel}
          accessibilityHint="Choose a photo from your library or camera"
          hitSlop={hitSlop}
          testID={`${testID}-pick`}
          onPress={onPickPhoto}
          style={(state) =>
            ensureMinTouchTarget({
              ...styles.pickButton,
              backgroundColor: colors.brand.yolk,
              opacity: state.pressed ? 0.88 : 1,
            })
          }
        >
          <Text variant="caption" style={styles.pickLabel}>
            {pickLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function pickRecipePhotoSource(handlers: {
  library: () => void;
  camera: () => void;
}): void {
  if (Platform.OS === 'web') {
    handlers.library();
    return;
  }
  Alert.alert('Recipe photo', 'Choose a source', [
    { text: 'Photo library', onPress: handlers.library },
    { text: 'Camera', onPress: handlers.camera },
    { text: 'Cancel', style: 'cancel' },
  ]);
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    width: '100%',
  },
  placeholder: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chick: {
    width: 56,
    height: 56,
    borderRadius: radius.card,
    borderWidth: 1,
    position: 'relative',
  },
  eye: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    top: 18,
    left: 14,
  },
  eyeRight: {
    left: 34,
  },
  beak: {
    position: 'absolute',
    width: 12,
    height: 8,
    borderRadius: 4,
    top: 30,
    left: 22,
  },
  scrimTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '34%',
  },
  scrimBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '42%',
  },
  titleWrap: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.lg,
  },
  titleOnPhoto: {
    color: '#FFFDF8',
  },
  pickButton: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    minHeight: 44,
    justifyContent: 'center',
  },
  pickLabel: {
    fontWeight: '700',
  },
});
