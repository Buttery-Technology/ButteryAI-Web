import { GET_MY_CLUSTERS } from "../api";
import { requestOrg } from "../lib/orgRequest";
import type { WorkspaceListResponse } from "../types/workspace";
import { useOrgQuery } from "./useOrgQuery";

export function useWorkspaces() {
  const { result, isLoading, refetch } = useOrgQuery<WorkspaceListResponse>("workspaces", () => requestOrg<WorkspaceListResponse>(GET_MY_CLUSTERS()));
  return {
    workspaces: result?.ok ? (result.data?.clusters ?? []) : [],
    isLoading,
    error: result && !result.ok ? result.message : null,
    loaded: result?.ok === true,
    refetch,
  };
}
