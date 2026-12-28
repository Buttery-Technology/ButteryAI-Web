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
  platformTokensUsed?: number;
  credits?: CreditsSummary | null;
}

export type TopUpPack = "usd10" | "usd25" | "usd100";

export interface TopUpCheckout {
  url?: string;
}
