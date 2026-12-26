import { useCallback } from "react";
import { CREATE_ORG_ROLE, DELETE_ORG_ROLE, LIST_ORG_ROLES, UPDATE_ORG_ROLE } from "../api";
import { requestOrg, type OrgResult } from "../lib/orgRequest";
import type { OrgCustomRole, OrgCustomRoleListResponse } from "../types/org";
import { useOrgQuery } from "./useOrgQuery";

export function useOrgRoles(orgID: string | undefined, enabled = true) {
  const id = orgID ?? "";
  const { result, isLoading, refetch } = useOrgQuery<OrgCustomRoleListResponse>(orgID && enabled ? orgID : null, () =>
    requestOrg<OrgCustomRoleListResponse>(LIST_ORG_ROLES(id)),
  );

  const afterWrite = useCallback(
    async <T,>(write: OrgResult<T>) => {
      if (write.ok) await refetch();
      return write;
    },
    [refetch],
  );

  const createRole = useCallback(
    (name: string, permissions: string[]) => requestOrg<OrgCustomRole>(CREATE_ORG_ROLE(id, name, permissions)).then(afterWrite),
    [id, afterWrite],
  );

  const updateRole = useCallback(
    (roleID: string, changes: { name?: string; permissions?: string[] }) =>
      requestOrg<OrgCustomRole>(UPDATE_ORG_ROLE(id, roleID, changes)).then(afterWrite),
    [id, afterWrite],
  );

  const deleteRole = useCallback((roleID: string) => requestOrg(DELETE_ORG_ROLE(id, roleID)).then(afterWrite), [id, afterWrite]);

  return {
    roles: result?.ok ? (result.data?.roles ?? []) : [],
    isLoading,
    error: result !== null && !result.ok ? result.message : null,
    refetch,
    createRole,
    updateRole,
    deleteRole,
  };
}
