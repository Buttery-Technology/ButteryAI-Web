import { LIST_WORKSPACE_INVITES } from "../api";
import { requestOrg } from "../lib/orgRequest";
import type { WorkspaceInviteListResponse } from "../types/workspace";
import { useOrgQuery } from "./useOrgQuery";

export function useWorkspaceInvites(clusterID: string | undefined, enabled: boolean) {
  const { result, isLoading, refetch } = useOrgQuery<WorkspaceInviteListResponse>(clusterID && enabled ? clusterID : null, () =>
    requestOrg<WorkspaceInviteListResponse>(LIST_WORKSPACE_INVITES(clusterID ?? "")),
  );
  return {
    invites: result?.ok ? (result.data?.invites ?? []) : [],
    isLoading,
    error: result && !result.ok ? result.message : null,
    refetch,
  };
}
