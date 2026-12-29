export type PlanTier = "free" | "pro" | "team" | "enterprise";

export interface Plan {
  tier: PlanTier | string;
  displayName: string;
  priceId?: string;
  currentMonthlyPriceCents: number;
  listMonthlyPriceCents: number;
  currency: string;
  features: string[];
  minimumSeats?: number;
  billsTo: string;
  displayOrder: number;
  tagline?: string;
  includedCredits?: number;
  creditsPooled?: boolean;
}

export interface PlanListResponse {
  plans: Plan[];
}

export interface MySubscription {
  planTier: PlanTier | string;
  status: string;
  currentPeriodStart?: string;
  currentPeriodEnd?: string;
  cancelAtPeriodEnd: boolean;
  quantity?: number;
  overageEnabled: boolean;
  entitlements: { key: string; limit?: number }[];
}

export interface StripeRedirect {
  url: string;
}

export interface SeatUpdateResponse {
  quantity: number;
  currentPeriodEnd?: string;
  prorationAmountCents?: number;
}

export interface OrgUsageSummary {
  billingPeriod: string;
  scope: "org";
  orgID?: string;
  platformTokensUsed: number;
  userProvidedTokensUsed: number;
  localTokensUsed: number;
  engineTokensUsed: number;
  cachedInputTokens?: number;
  cacheCreationTokens?: number;
  reasoningTokens?: number;
}

export interface UserProfile {
  id: string;
  name: string;
  username?: string;
  email: string;
  country?: string;
  industry?: string;
  purpose?: string;
  primaryOrganizationID?: string;
}

export interface UserExtensionConfig {
  id: string;
  provider: string;
  mode?: "platform" | "user";
  apiKey?: string;
  organizationID?: string;
  projectID?: string;
  adminKey?: string;
  createdAt?: string;
  updatedAt?: string;
}
