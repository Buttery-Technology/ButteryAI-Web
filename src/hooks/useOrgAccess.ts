import { GET_ORG_PERMISSIONS_ME } from "../api";
import { can } from "../lib/teamAccess";
import { requestOrg } from "../lib/orgRequest";
import type { OrgPermissionsMe } from "../types/org";
import { useOrgQuery } from "./useOrgQuery";

export function useOrgAccess(orgID: string | undefined) {
  const { result, isLoading, refetch } = useOrgQuery<OrgPermissionsMe>(orgID ?? null, () =>
    requestOrg<OrgPermissionsMe>(GET_ORG_PERMISSIONS_ME(orgID ?? "")),
  );
  const access = result?.ok ? result.data : null;
  const permissions = access?.permissions ?? [];
  return {
    access,
    role: access?.role ?? "",
    permissions,
    isLoading,
    unsupported: result !== null && !result.ok && result.status === 404,
    error: result !== null && !result.ok ? result.message : null,
    canManageMembers: can(permissions, "members.manage"),
    canManageRoles: can(permissions, "roles.manage"),
    customRolesEnabled: access?.customRolesEnabled === true,
    refetch,
  };
}
