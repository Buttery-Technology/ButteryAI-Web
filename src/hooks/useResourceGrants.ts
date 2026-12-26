import { useCallback } from "react";
import { CREATE_RESOURCE_GRANT, DELETE_RESOURCE_GRANT, LIST_RESOURCE_GRANTS } from "../api";
import { requestOrg } from "../lib/orgRequest";
import type { ResourceGrant, ResourceGrantListResponse } from "../types/org";
import { useOrgQuery } from "./useOrgQuery";

export function useResourceGrants(orgID: string | undefined, type?: string, resourceID?: string) {
  const id = orgID ?? "";
  const key = orgID && type && resourceID ? `${orgID}|${type}|${resourceID}` : null;
  const { result, isLoading, refetch } = useOrgQuery<ResourceGrantListResponse>(key, () =>
    requestOrg<ResourceGrantListResponse>(LIST_RESOURCE_GRANTS(id, type ?? "", resourceID ?? "")),
  );

  const createGrant = useCallback(
    async (grantType: string, grantResourceID: string, userID: string, permission: string) => {
      const write = await requestOrg<ResourceGrant>(CREATE_RESOURCE_GRANT(id, grantType, grantResourceID, userID, permission));
      if (write.ok) await refetch();
      return write;
    },
    [id, refetch],
  );

  const revokeGrant = useCallback(
    async (grantType: string, grantResourceID: string, grantID: string) => {
      const write = await requestOrg(DELETE_RESOURCE_GRANT(id, grantType, grantResourceID, grantID));
      if (write.ok) await refetch();
      return write;
    },
    [id, refetch],
  );

  return {
    grants: result?.ok ? (result.data?.grants ?? []) : [],
    isLoading,
    error: result !== null && !result.ok ? result.message : null,
    refetch,
    createGrant,
    revokeGrant,
  };
}
