import { GET_USAGE_SUMMARY } from "../api";
import { requestOrg } from "../lib/orgRequest";
import type { UsageSummary } from "../types/usage";
import { useOrgQuery } from "./useOrgQuery";
import useUserContext from "./useUserContext";

export function useUsageSummary() {
  const { user } = useUserContext();
  const { result, isLoading, refetch } = useOrgQuery<UsageSummary>(user?.id ?? null, () =>
    requestOrg<UsageSummary>(GET_USAGE_SUMMARY()),
  );
  return {
    summary: result?.ok ? (result.data ?? null) : null,
    error: result && !result.ok ? result.message : null,
    isLoading,
    refetch,
  };
}
