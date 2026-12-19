
import { PAYMENT, type Entitlement, type UnlockPricing } from '@/features/trust/freeTier';

export type InfluencerCodeKind = 'discount' | 'admin';

export type InfluencerCodeDefinition = {
  code: string;
  influencerId: string;
  kind: InfluencerCodeKind;
  discountedPriceCents?: number;
};

export const INFLUENCER_CODE_REGISTRY: readonly InfluencerCodeDefinition[] = [
  {
    code: 'WHISK499',
    influencerId: 'demo',
    kind: 'discount',
    discountedPriceCents: PAYMENT.discountedPriceCents,
  },
  {
    code: 'WHISK-ADMIN-DEMO',
    influencerId: 'demo',
    kind: 'admin',
  },
] as const;

export type RedeemCodeResult =
  | {
      ok: true;
      kind: 'discount';
      definition: InfluencerCodeDefinition;
      pricing: UnlockPricing;
      message: string;
    }
  | {
      ok: true;
      kind: 'admin';
      definition: InfluencerCodeDefinition;
      entitlement: Extract<Entitlement, 'admin'>;
      message: string;
    }
  | {
      ok: false;
      reason: 'empty' | 'unknown' | 'already_admin';
      message: string;
    };

export function normalizeInfluencerCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function findInfluencerCode(raw: string): InfluencerCodeDefinition | null {
  const normalized = normalizeInfluencerCode(raw);
  if (!normalized) return null;
  return (
    INFLUENCER_CODE_REGISTRY.find((entry) => normalizeInfluencerCode(entry.code) === normalized) ??
    null
  );
}

export function pricingForDiscountCode(definition: InfluencerCodeDefinition | null): UnlockPricing {
  if (!definition || definition.kind !== 'discount') {
    return {
      priceCents: PAYMENT.oneTimePriceCents,
      priceLabel: PAYMENT.oneTimePriceLabel,
      isDiscounted: false,
      influencerCode: null,
      influencerId: null,
    };
  }
  const priceCents = definition.discountedPriceCents ?? PAYMENT.discountedPriceCents;
  return {
    priceCents,
    priceLabel: formatUsdFromCents(priceCents),
    isDiscounted: true,
    influencerCode: definition.code,
    influencerId: definition.influencerId,
  };
}

export function formatUsdFromCents(cents: number): string {
  const dollars = cents / 100;
  return `$${dollars.toFixed(2)}`;
}

export function redeemInfluencerCode(
  raw: string,
  options: { currentEntitlement?: Entitlement } = {},
): RedeemCodeResult {
  const normalized = normalizeInfluencerCode(raw);
  if (!normalized) {
    return {
      ok: false,
      reason: 'empty',
      message: 'Enter an influencer or admin code.',
    };
  }

  const definition = findInfluencerCode(normalized);
  if (!definition) {
    return {
      ok: false,
      reason: 'unknown',
      message: 'That code isn’t recognized. Check the spelling and try again.',
    };
  }

  if (definition.kind === 'admin') {
    if (options.currentEntitlement === 'admin') {
      return {
        ok: false,
        reason: 'already_admin',
        message: 'Admin access is already active on this device.',
      };
    }
    return {
      ok: true,
      kind: 'admin',
      definition,
      entitlement: 'admin',
      message: `Admin code applied for ${definition.influencerId}. All features are unlocked on this device.`,
    };
  }

  const pricing = pricingForDiscountCode(definition);
  return {
    ok: true,
    kind: 'discount',
    definition,
    pricing,
    message: `Influencer code applied. Unlock is ${pricing.priceLabel} one time (was ${PAYMENT.oneTimePriceLabel}).`,
  };
}
