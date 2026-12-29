import type { UsageSummary } from "../types/usage";

export function formatTokens(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(Math.round(value));
}

export type BudgetTone = "ok" | "warn" | "over";

export interface BudgetView {
  title: string;
  unlimited: boolean;
  percentLabel: string;
  fraction: number;
  tone: BudgetTone;
  usedLabel: string | null;
  overage: boolean;
  paused: boolean;
}

export const BUDGET_FOOTER =
  "Only platform tokens count toward this allowance. Your provider handles billing for your API keys. On-device models use no cloud tokens.";

export function budgetView(summary: UsageSummary): BudgetView {
  const limit = summary.platformTokensLimit ?? 0;
  const unlimited = limit < 0;
  const used = summary.platformUsed ?? summary.platformTokensUsed ?? 0;
  const percentage = Math.max(0, summary.percentage ?? (limit > 0 ? used / limit : 0));
  const fraction = Math.min(percentage, 1);
  const over = !unlimited && percentage >= 1;
  return {
    title: summary.orgPooledPlatformUsed != null ? "Organization token pool" : "Plan allowance",
    unlimited,
    percentLabel: unlimited ? "Unlimited" : `${Math.floor(percentage * 100)}%`,
    fraction: unlimited ? 0 : fraction,
    tone: unlimited || percentage < 0.8 ? "ok" : percentage < 1 ? "warn" : "over",
    usedLabel: unlimited ? null : `${formatTokens(used)} of ${formatTokens(limit)} used this period`,
    overage: over && summary.overageEnabled === true,
    paused: over && summary.overageEnabled !== true,
  };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const shortDate = (date: Date) => `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`;

export function periodLabel(summary: Pick<UsageSummary, "period" | "billingPeriod">): string {
  const start = summary.period?.start ? new Date(summary.period.start) : null;
  const end = summary.period?.end ? new Date(new Date(summary.period.end).getTime() - 1000) : null;
  if (start && end && !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) return `${shortDate(start)} – ${shortDate(end)}`;
  return summary.billingPeriod ?? "";
}

export function periodEndLabel(summary: Pick<UsageSummary, "period">): string | null {
  const end = summary.period?.end ? new Date(summary.period.end) : null;
  return end && !Number.isNaN(end.getTime()) ? shortDate(end) : null;
}

export interface BreakdownRow {
  label: string;
  tokens: number;
  total?: boolean;
}

export function breakdownRows(summary: UsageSummary, options: { creditsMode: boolean; freeTier: boolean }): BreakdownRow[] {
  const billed = summary.platformUsed ?? summary.platformTokensUsed ?? 0;
  const engine = summary.engineTokensUsed ?? 0;
  const keys = summary.userProvidedTokensUsed ?? 0;
  const local = summary.localTokensUsed ?? 0;
  const rows: BreakdownRow[] = [];
  if (options.creditsMode) {
    rows.push({ label: "Billed in credits", tokens: billed + engine });
    rows.push({ label: "Your API keys (free)", tokens: keys });
    rows.push({ label: "Local (free)", tokens: local });
  } else {
    const unlimited = (summary.platformTokensLimit ?? 0) < 0;
    rows.push({ label: unlimited ? "Used on your unlimited plan" : "Billed to your plan", tokens: billed });
    if (engine > 0) rows.push({ label: options.freeTier ? "Covered by ButteryAI (capped)" : "Covered by ButteryAI", tokens: engine });
    rows.push({ label: "Your API keys", tokens: keys });
    rows.push({ label: "On-device", tokens: local });
  }
  rows.push({ label: "Total tokens (all sources)", tokens: billed + engine + keys + local, total: true });
  return rows;
}

export function cacheCaption(summary: Pick<UsageSummary, "cachedInputTokens" | "cacheCreationTokens" | "reasoningTokens">): string | null {
  const parts: string[] = [];
  if ((summary.cachedInputTokens ?? 0) > 0) parts.push(`cache read ${formatTokens(summary.cachedInputTokens!)}`);
  if ((summary.cacheCreationTokens ?? 0) > 0) parts.push(`cache write ${formatTokens(summary.cacheCreationTokens!)}`);
  if ((summary.reasoningTokens ?? 0) > 0) parts.push(`reasoning ${formatTokens(summary.reasoningTokens!)}`);
  return parts.length ? `Includes ${parts.join(" · ")}` : null;
}

export function breakdownFooter(options: { creditsMode: boolean; freeTier: boolean }): string | null {
  if (options.creditsMode) return null;
  const base =
    "ButteryAI covers Intelligence tasks such as topic detection, planning and tool routing when they use platform credentials. These tokens don’t count toward your plan’s token budget.";
  return options.freeTier ? `${base} The Free plan has a separate monthly cloud allowance for these tasks.` : base;
}
