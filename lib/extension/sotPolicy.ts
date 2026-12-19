export const WEB_DESKTOP_SOT_POLICY = {
  isDomainSourceOfTruth: false as const,
  role: 'capture_and_preview_relay' as const,
  mobileSqliteRemainsCanonical: true as const,
  mayClaimCloudSyncedLibrary: false as const,
  mayWriteMobileSqliteDirectly: false as const,
  requiresSyncContractsFrom: ['P2-W1', 'P2-W2'] as const,
} as const;

export type WebDesktopSotPolicy = typeof WEB_DESKTOP_SOT_POLICY;
