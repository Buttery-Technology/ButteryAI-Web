import { LIST_WORKSPACE_MEMBERS } from "../api";
import { requestOrg, type OrgResult } from "../lib/orgRequest";
import type { WorkspaceMember, WorkspaceMemberListResponse } from "../types/workspace";
import { useOrgQuery } from "./useOrgQuery";

const MAX_PAGES = 50;

async function loadAllMembers(clusterID: string): Promise<OrgResult<WorkspaceMemberListResponse>> {
  const members: WorkspaceMember[] = [];
  let total = 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    const result = await requestOrg<WorkspaceMemberListResponse>(LIST_WORKSPACE_MEMBERS(clusterID, members.length));
    if (!result.ok) return result;
    const batch = result.data?.members ?? [];
    total = result.data?.total ?? 0;
    members.push(...batch);
    if (batch.length === 0 || members.length >= total) break;
  }
  return { ok: true, status: 200, data: { members, total: Math.max(total, members.length) } };
}

export function useWorkspaceMembers(clusterID: string | undefined) {
  const { result, isLoading, refetch } = useOrgQuery<WorkspaceMemberListResponse>(clusterID ?? null, () => loadAllMembers(clusterID ?? ""));
  return {
    members: result?.ok ? (result.data?.members ?? []) : [],
    isLoading,
    error: result && !result.ok ? result.message : null,
    forbidden: !!result && !result.ok && (result.kind === "forbidden" || result.kind === "not-found"),
    loaded: result?.ok === true,
    refetch,
  };
}
