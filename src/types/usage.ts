export interface CreditsSummary {
  included: string;
  includedUsed: string;
  topUp: string;
  held: string;
  available: string;
  periodEnd: string;
  pooled: boolean;
  enforced: boolean;
}

export interface UsageSummary {
  billingPeriod?: string;
  platformTokensUsed?: number;
  platformTokensLimit?: number;
  userProvidedTokensUsed?: number;
  localTokensUsed?: number;
  engineTokensUsed?: number;
  percentage?: number;
  period?: { start: string; end: string } | null;
  platformUsed?: number;
  allowance?: number;
  overageEnabled?: boolean;
  platformHardCap?: boolean;
  orgPooledPlatformUsed?: number;
  cachedInputTokens?: number;
  cacheCreationTokens?: number;
  reasoningTokens?: number;
  credits?: CreditsSummary | null;
}

export type TopUpPack = "usd12" | "usd30" | "usd120";

export interface TopUpCheckout {
  url?: string;
}
