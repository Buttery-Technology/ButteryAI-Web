import { useCallback } from "react";
import { ADD_ORG_MEMBER, LIST_ORG_MEMBERS, LOOKUP_USER_BY_EMAIL, REMOVE_ORG_MEMBER, UPDATE_ORG_MEMBER } from "../api";
import { requestOrg, type OrgResult } from "../lib/orgRequest";
import type { OrgMember, OrgMemberListResponse, UserLookupResponse } from "../types/org";
import { useOrgQuery } from "./useOrgQuery";

const MAX_PAGES = 50;

async function loadAllMembers(orgID: string): Promise<OrgResult<OrgMemberListResponse>> {
  const members: OrgMember[] = [];
  let total = 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    const result = await requestOrg<OrgMemberListResponse>(LIST_ORG_MEMBERS(orgID, members.length));
    if (!result.ok) return result;
    const batch = result.data?.members ?? [];
    total = result.data?.total ?? 0;
    members.push(...batch);
    if (batch.length === 0 || members.length >= total) break;
  }
  return { ok: true, status: 200, data: { members, total: Math.max(total, members.length) } };
}

export function useOrgMembers(orgID: string | undefined, enabled = true) {
  const id = orgID ?? "";
  const { result, isLoading, refetch } = useOrgQuery<OrgMemberListResponse>(orgID && enabled ? orgID : null, () => loadAllMembers(id));

  const afterWrite = useCallback(
    async <T,>(write: OrgResult<T>) => {
      if (write.ok) await refetch();
      return write;
    },
    [refetch],
  );

  const updateMember = useCallback(
    (userID: string, role: string, customRoleID?: string | null) =>
      requestOrg(UPDATE_ORG_MEMBER(id, userID, role, customRoleID)).then(afterWrite),
    [id, afterWrite],
  );

  const removeMember = useCallback(
    (userID: string) => requestOrg(REMOVE_ORG_MEMBER(id, userID)).then(afterWrite),
    [id, afterWrite],
  );

  const addMemberByEmail = useCallback(
    async (email: string, role: string) => {
      const lookup = await requestOrg<UserLookupResponse>(LOOKUP_USER_BY_EMAIL(email), {
        fallback: "No ButteryAI account uses that email.",
      });
      if (!lookup.ok) return lookup;
      if (!lookup.data?.id) {
        return { ok: false as const, status: lookup.status, kind: "bad-response" as const, message: "The lookup returned no account." };
      }
      return requestOrg(ADD_ORG_MEMBER(id, lookup.data.id, role)).then(afterWrite);
    },
    [id, afterWrite],
  );

  const members = result?.ok ? (result.data?.members ?? []) : [];
  return {
    members,
    total: result?.ok ? (result.data?.total ?? members.length) : 0,
    isLoading,
    error: result !== null && !result.ok ? result.message : null,
    refetch,
    updateMember,
    removeMember,
    addMemberByEmail,
  };
}
