const UNKNOWN_PLAN = "\u2014";

const TIER_LABELS = new Map<string, string>([
  ["free", "Free"],
  ["pro", "Pro"],
  ["team", "Team"],
  ["enterprise", "Enterprise"],
]);

type PlanSource = { subscription?: { planTier?: string | null } | null } | null | undefined;

export function planLabel(user: PlanSource): string {
  const tier = user?.subscription?.planTier;
  if (typeof tier !== "string" || tier.trim() === "") return UNKNOWN_PLAN;
  return TIER_LABELS.get(tier.trim().toLowerCase()) ?? "Free";
}
