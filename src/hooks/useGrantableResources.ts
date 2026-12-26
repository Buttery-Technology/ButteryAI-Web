import { LIST_GRANTABLE_RESOURCES } from "../api";
import { requestOrg } from "../lib/orgRequest";
import type { GrantableResourceListResponse } from "../types/org";
import { useOrgQuery } from "./useOrgQuery";

export function useGrantableResources(orgID: string | undefined, type: string, search: string, enabled = true) {
  const key = orgID && enabled ? `${orgID}|${type}|${search}` : null;
  const { result, isLoading } = useOrgQuery<GrantableResourceListResponse>(key, () =>
    requestOrg<GrantableResourceListResponse>(LIST_GRANTABLE_RESOURCES(orgID ?? "", type, { search })),
  );
  const items = result?.ok ? (result.data?.items ?? []) : [];
  return {
    items,
    total: result?.ok ? (result.data?.total ?? items.length) : 0,
    isLoading,
    unsupported: result !== null && !result.ok && result.status === 404,
    error: result !== null && !result.ok && result.status !== 404 ? result.message : null,
  };
}
