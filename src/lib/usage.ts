import type { TopUpPack, UsageSummary } from "../types/usage";

export interface CreditsView {
  available: number;
  included: number;
  includedUsed: number;
  topUp: number;
  periodEnd: string;
  pooled: boolean;
  percentUsed: number | null;
}

export const CLOUD_CREDITS_NOTE = "Cloud calls on ButteryAI use credits. Your own keys and local models are free.";

export const TOP_UP_PACKS: { id: TopUpPack; credits: number; price: string }[] = [
  { id: "usd12", credits: 4000, price: "$12" },
  { id: "usd30", credits: 10000, price: "$30" },
  { id: "usd120", credits: 40000, price: "$120" },
];

function parseCredits(value: unknown): number | null {
  const parsed = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof parsed === "number" && Number.isFinite(parsed) ? parsed : null;
}

/** Null unless the server reports an enforced, readable credit balance. Amounts are already whole credits. */
export function creditsView(summary: UsageSummary | null | undefined): CreditsView | null {
  const credits = summary?.credits;
  if (!credits || credits.enforced !== true) return null;
  const available = parseCredits(credits.available);
  const included = parseCredits(credits.included);
  const includedUsed = parseCredits(credits.includedUsed);
  const topUp = parseCredits(credits.topUp);
  if (available === null || included === null || includedUsed === null || topUp === null) return null;
  return {
    available,
    included,
    includedUsed,
    topUp,
    periodEnd: credits.periodEnd,
    pooled: credits.pooled === true,
    percentUsed: included > 0 ? Math.min(100, Math.max(0, (includedUsed / included) * 100)) : null,
  };
}

export function formatCredits(value: number, locale?: string): string {
  return Math.max(0, Math.floor(value)).toLocaleString(locale);
}

export function creditsLeftLabel(value: number, locale?: string): string {
  const whole = Math.max(0, Math.floor(value));
  return `${formatCredits(whole, locale)} ${whole === 1 ? "credit" : "credits"} left`;
}

export function topUpErrorMessage(status: number, message: string): string {
  return status === 403 && /missing required permission|don't have permission/i.test(message)
    ? "Ask a team owner to add credits."
    : message;
}

export function isCheckoutURL(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "checkout.stripe.com" && !url.username && !url.password && !url.port;
  } catch {
    return false;
  }
}
