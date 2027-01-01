import { GET_MY_SUBSCRIPTION } from "../api";
import { requestOrg } from "../lib/orgRequest";
import { planGate, type PlanGate } from "../lib/planGate";
import type { MySubscription } from "../types/billing";
import { useOrgQuery } from "./useOrgQuery";
import useUserContext from "./useUserContext";

export function usePlanGate(key: string): PlanGate {
  const { user } = useUserContext();
  const subscription = useOrgQuery<MySubscription>(user?.id ?? null, () => requestOrg<MySubscription>(GET_MY_SUBSCRIPTION()));
  return planGate(subscription.result, key);
}
