import { type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SyncStatusBanner } from '@/components/ui/SyncStatusBanner';
import type { SyncBannerStatus } from '@/data/contracts';
import { useSyncStatusStore } from '@/data/sync/statusStore';
import { spacing } from '@/constants/tokens';
import { useTheme } from '@/theme/ThemeProvider';

export type ScreenProps = ViewProps & {
  children: ReactNode;
  scroll?: boolean;
  showSyncStatus?: boolean;
  /** Override store-backed status (tests / rare screen-local cases). */
  syncStatus?: SyncBannerStatus;
};

export function Screen({
  children,
  scroll = true,
  showSyncStatus = true,
  syncStatus: syncStatusOverride,
  style,
  ...rest
}: ScreenProps) {
  const { colors } = useTheme();
  const storeStatus = useSyncStatusStore((s) => s.status);
  const syncStatus = syncStatusOverride ?? storeStatus;

  const body = (
    <>
      {showSyncStatus ? (
        <View style={styles.syncSlot}>
          <SyncStatusBanner status={syncStatus} />
        </View>
      ) : null}
      {children}
    </>
  );

  return (
    <SafeAreaView
      edges={['left', 'right']}
      style={[styles.safe, { backgroundColor: colors.canvas }]}
      {...rest}
    >
      {scroll ? (
            <ScrollView
              contentContainerStyle={[styles.content, style]}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
          {body}
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.fill, style]}>{body}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  fill: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  syncSlot: {
    marginBottom: spacing.sm,
  },
});
