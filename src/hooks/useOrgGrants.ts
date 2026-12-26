import { LIST_ORG_GRANTS } from "../api";
import { requestOrg, type OrgResult } from "../lib/orgRequest";
import type { OrgGrant, OrgGrantListResponse } from "../types/org";
import { useOrgQuery } from "./useOrgQuery";

const PAGE = 200;
const MAX_PAGES = 5;

async function loadGrants(orgID: string, userID?: string, resourceType?: string): Promise<OrgResult<OrgGrantListResponse>> {
  const grants: OrgGrant[] = [];
  let total = 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    const result = await requestOrg<OrgGrantListResponse>(
      LIST_ORG_GRANTS(orgID, { userID, resourceType, limit: PAGE, offset: grants.length }),
    );
    if (!result.ok) return result;
    const batch = result.data?.grants ?? [];
    total = result.data?.total ?? 0;
    grants.push(...batch);
    if (batch.length === 0 || grants.length >= total) break;
  }
  return { ok: true, status: 200, data: { grants, total: Math.max(total, grants.length) } };
}

export function useOrgGrants(orgID: string | undefined, filter: { userID?: string; resourceType?: string } = {}, enabled = true) {
  const key = orgID && enabled ? `${orgID}|${filter.userID ?? ""}|${filter.resourceType ?? ""}` : null;
  const { result, isLoading, refetch } = useOrgQuery<OrgGrantListResponse>(key, () =>
    loadGrants(orgID ?? "", filter.userID, filter.resourceType),
  );
  const grants = result?.ok ? (result.data?.grants ?? []) : [];
  const total = result?.ok ? (result.data?.total ?? grants.length) : 0;
  return {
    grants,
    total,
    truncated: grants.length < total,
    isLoading,
    unsupported: result !== null && !result.ok && result.status === 404,
    error: result !== null && !result.ok && result.status !== 404 ? result.message : null,
    refetch,
  };
}
