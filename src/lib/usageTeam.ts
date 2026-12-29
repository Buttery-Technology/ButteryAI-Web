import type { OrgUsageSummary } from "../types/billing";
import { normalizeTier } from "./billing";

export const SUBSCRIPTION_HELP = "Your plan, seats and billing are managed on the Plans & Billing page.";
export const ORG_USAGE_NOTE = "Organization totals cover every member for the selected month.";
export const NO_ORG_USAGE = "No usage recorded for this month.";

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function currentPeriod(now: Date): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function shiftPeriod(period: string, delta: number): string {
  const match = /^(\d{4})-(\d{2})$/.exec(period);
  if (!match) return period;
  const index = Number(match[1]) * 12 + (Number(match[2]) - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

export function canGoNext(period: string, now: Date): boolean {
  return period < currentPeriod(now);
}

export function periodTitle(period: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(period);
  const month = match ? MONTH_NAMES[Number(match[2]) - 1] : undefined;
  return month ? `${month} ${match![1]}` : period;
}

export function canSeeOrgUsage(options: { orgRole?: string; primaryOrgIsShared: boolean }): boolean {
  return options.primaryOrgIsShared && (options.orgRole === "owner" || options.orgRole === "admin");
}

export type SubscriptionAction = "Upgrade" | "Top up" | "View Plan";

export function subscriptionAction(tier: string | undefined, creditsEnforced: boolean, canBill: boolean): SubscriptionAction {
  if (!creditsEnforced) return "View Plan";
  const normalized = normalizeTier(tier);
  if (normalized === "free") return "Upgrade";
  if (normalized === "pro") return "Top up";
  if (normalized === "team" && canBill) return "Top up";
  return "View Plan";
}

export function billedViaLabel(orgName: string | null | undefined): string {
  return orgName ? `Billed via ${orgName}` : "Personal";
}

export interface OrgUsageRow {
  label: string;
  tokens: number;
  total?: boolean;
}

export function orgUsageRows(summary: Pick<OrgUsageSummary, "platformTokensUsed" | "userProvidedTokensUsed" | "localTokensUsed" | "engineTokensUsed">): OrgUsageRow[] {
  const platform = summary.platformTokensUsed ?? 0;
  const engine = summary.engineTokensUsed ?? 0;
  const keys = summary.userProvidedTokensUsed ?? 0;
  const local = summary.localTokensUsed ?? 0;
  const rows: OrgUsageRow[] = [{ label: "Platform", tokens: platform }];
  if (engine > 0) rows.push({ label: "Covered by ButteryAI", tokens: engine });
  rows.push({ label: "Your API keys", tokens: keys }, { label: "On-device", tokens: local });
  rows.push({ label: "Total tokens (all sources)", tokens: platform + engine + keys + local, total: true });
  return rows;
}

export function orgUsageEmpty(summary: Pick<OrgUsageSummary, "platformTokensUsed" | "userProvidedTokensUsed" | "localTokensUsed" | "engineTokensUsed">): boolean {
  return orgUsageRows(summary).every((row) => row.tokens === 0);
}
