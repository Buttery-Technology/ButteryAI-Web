import type { MySubscription } from "../types/billing";
import type { OrgResult } from "./orgRequest";

export type PlanGate = "loading" | "allowed" | "upgrade";

/** A failed subscription read is "allowed": the server enforces the plan. */
export function planGate(result: OrgResult<Pick<MySubscription, "entitlements">> | null, key: string): PlanGate {
  if (!result) return "loading";
  const entitlements = result.ok ? result.data?.entitlements : undefined;
  if (!entitlements) return "allowed";
  return entitlements.some((e) => e.key === key) ? "allowed" : "upgrade";
}
