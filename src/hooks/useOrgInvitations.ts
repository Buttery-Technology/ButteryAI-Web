import { useCallback } from "react";
import { CREATE_ORG_INVITATION, LIST_ORG_INVITATIONS, REVOKE_ORG_INVITATION } from "../api";
import { requestOrg, type OrgResult } from "../lib/orgRequest";
import type { OrgInvitationListResponse } from "../types/org";
import { useOrgQuery } from "./useOrgQuery";

export function useOrgInvitations(orgID: string | undefined, enabled: boolean) {
  const id = orgID ?? "";
  const { result, isLoading, refetch } = useOrgQuery<OrgInvitationListResponse>(orgID && enabled ? orgID : null, () =>
    requestOrg<OrgInvitationListResponse>(LIST_ORG_INVITATIONS(id), { context: "invitations" }),
  );

  const afterWrite = useCallback(
    async <T,>(write: OrgResult<T>) => {
      if (write.ok) await refetch();
      return write;
    },
    [refetch],
  );

  const invite = useCallback(
    (email: string, role: string) => requestOrg(CREATE_ORG_INVITATION(id, email, role), { context: "invitations" }).then(afterWrite),
    [id, afterWrite],
  );

  const revoke = useCallback(
    (invitationID: string) => requestOrg(REVOKE_ORG_INVITATION(id, invitationID), { context: "invitations" }).then(afterWrite),
    [id, afterWrite],
  );

  const featureOff = result !== null && !result.ok && result.kind === "feature-off";
  const notAllowed = result !== null && !result.ok && result.status === 403;
  return {
    invitations: result?.ok ? (result.data?.invitations ?? []) : [],
    isLoading: enabled && isLoading,
    featureOff,
    available: result !== null && !featureOff && !notAllowed,
    error: result !== null && !result.ok && !featureOff && !notAllowed ? result.message : null,
    refetch,
    invite,
    revoke,
  };
}
