import type { Plan } from "../types/billing";

const TIER_RANK: Record<string, number> = { free: 0, pro: 1, team: 2, enterprise: 3 };

export const SALES_MAILTO = "mailto:sales@buttery.technology?subject=ButteryAI%20Enterprise";
export const SUPPORT_MAILTO = "mailto:support@buttery.technology";
export const TEAM_MIN_SEATS = 3;
export const TEAM_MAX_SEATS = 50;

export function normalizeTier(tier: string | null | undefined): string {
  const value = (tier ?? "").trim().toLowerCase();
  return value in TIER_RANK ? value : "free";
}

export function tierRank(tier: string | null | undefined): number {
  return TIER_RANK[normalizeTier(tier)];
}

export function formatCents(cents: number, currency = "usd"): string {
  const amount = cents / 100;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency.toUpperCase(),
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `$${amount}`;
  }
}

export function planPrice(plan: Pick<Plan, "tier" | "currentMonthlyPriceCents" | "currency">): { amount: string; unit: string } {
  const tier = normalizeTier(plan.tier);
  const amount = formatCents(plan.currentMonthlyPriceCents, plan.currency);
  if (tier === "free") return { amount: "$0", unit: "forever" };
  if (tier === "enterprise") return { amount: `Starting at ${amount}`, unit: "/ month" };
  if (tier === "team") return { amount, unit: "/ seat / month" };
  return { amount, unit: "/ month" };
}

export type PlanAction = "current" | "manageSeats" | "contactSales" | "portal" | "checkout" | "teamSetup" | "unavailable";

export interface PlanCTA {
  action: PlanAction;
  label: string;
  disabled: boolean;
}

export function planCTA(plan: Pick<Plan, "tier" | "displayName" | "priceId">, currentTier: string | null | undefined, canManageSeats: boolean): PlanCTA {
  const tier = normalizeTier(plan.tier);
  const current = normalizeTier(currentTier);
  if (tier === current) {
    return tier === "team" && canManageSeats
      ? { action: "manageSeats", label: "Manage seats", disabled: false }
      : { action: "current", label: "Current plan", disabled: true };
  }
  if (tier === "enterprise") return { action: "contactSales", label: "Contact sales", disabled: false };
  if (tier === "free") return { action: "portal", label: "Switch to Free", disabled: false };
  const upgrade = tierRank(tier) > tierRank(current);
  if (!upgrade) return { action: "portal", label: `Downgrade to ${plan.displayName}`, disabled: false };
  if (!plan.priceId) return { action: "unavailable", label: `Upgrade to ${plan.displayName}`, disabled: true };
  return { action: tier === "team" ? "teamSetup" : "checkout", label: `Upgrade to ${plan.displayName}`, disabled: false };
}

export function showManageBilling(currentTier: string | null | undefined, canBill: boolean): boolean {
  const tier = normalizeTier(currentTier);
  return tier !== "free" && (tier !== "team" || canBill);
}

export function teamMinimumSeats(plan: Pick<Plan, "minimumSeats"> | null | undefined, memberCount: number): number {
  return Math.max(TEAM_MIN_SEATS, plan?.minimumSeats ?? TEAM_MIN_SEATS, memberCount);
}

export function clampSeats(value: number, minimum: number): number {
  if (!Number.isFinite(value)) return minimum;
  return Math.min(TEAM_MAX_SEATS, Math.max(minimum, Math.round(value)));
}

const STRIPE_HOSTS = new Set(["checkout.stripe.com", "billing.stripe.com"]);

export function isStripeURL(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && STRIPE_HOSTS.has(url.hostname) && !url.username && !url.password && !url.port;
  } catch {
    return false;
  }
}

export const TEAM_BILLING_MESSAGES = {
  changed: "Your account, organization or plan changed. Close this window and review the current details again.",
  owner: "Only the owner of a team organization can manage billing.",
  personalTeam:
    "Your Team plan is attached to a personal account. Contact support to move the subscription before inviting teammates. You don’t need to buy another plan.",
  paid: "This organization already has a paid plan. Manage it in Billing before starting another checkout.",
  seats: "Check the seat count and review the monthly cost.",
  unavailable: "Couldn’t verify Team billing. Refresh Billing before trying again.",
} as const;
