import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useOrganizations, useUserContext } from "@hooks";
import { ACCEPT_TEAM_INVITATION, DECLINE_TEAM_INVITATION, LIST_MY_TEAM_INVITATIONS } from "../../../api";
import { requestOrg } from "../../../lib/orgRequest";
import {
  inviteFailureMessage,
  inviteInboxState,
  isUnknownOutcome,
  reconcileAccept,
  reconcileFailureMessage,
  visibleInvitations,
  type InviteInboxState,
} from "../../../lib/teamInvites";
import type { OrgInvitation, OrgInvitationListResponse } from "../../../types/org";

export type ReplyOutcome =
  | { kind: "joined"; invitation: OrgInvitation }
  | { kind: "declined"; invitation: OrgInvitation }
  | { kind: "failed"; message: string };

interface TeamInvitationsValue {
  state: "loading" | InviteInboxState;
  invitations: OrgInvitation[];
  busyID: string | null;
  refetch: () => Promise<OrgInvitation[] | null>;
  accept: (invitation: OrgInvitation) => Promise<ReplyOutcome>;
  decline: (invitation: OrgInvitation) => Promise<ReplyOutcome>;
}

const NONE: TeamInvitationsValue = {
  state: "feature-off",
  invitations: [],
  busyID: null,
  refetch: async () => null,
  accept: async () => ({ kind: "failed", message: "" }),
  decline: async () => ({ kind: "failed", message: "" }),
};

const TeamInvitationsContext = createContext<TeamInvitationsValue>(NONE);

export const useTeamInvitations = () => useContext(TeamInvitationsContext);

export const TeamInvitationsProvider = ({ children }: { children: ReactNode }) => {
  const { user, refreshUser } = useUserContext();
  const { refetch: refetchOrgs } = useOrganizations();
  const userID = user?.id;
  const [inbox, setInbox] = useState<{ state: TeamInvitationsValue["state"]; items: OrgInvitation[] }>({ state: "loading", items: [] });
  const [busyID, setBusyID] = useState<string | null>(null);
  const sequence = useRef(0);
  const disabled = useRef(false);
  const refreshUserRef = useRef(refreshUser);

  useEffect(() => {
    refreshUserRef.current = refreshUser;
  });

  const load = useCallback(async () => {
    const ticket = ++sequence.current;
    const result = await requestOrg<OrgInvitationListResponse>(LIST_MY_TEAM_INVITATIONS(), { context: "invitations" });
    const items = result.ok ? visibleInvitations(result.data?.invitations, Date.now()) : [];
    const state = inviteInboxState(result);
    if (state === "feature-off") disabled.current = true;
    if (ticket === sequence.current) setInbox({ state, items });
    return result.ok ? items : null;
  }, []);

  useEffect(() => {
    if (!userID) return;
    disabled.current = false;
    setInbox({ state: "loading", items: [] });
    void load();
    const onVisible = () => {
      if (document.visibilityState === "visible" && !disabled.current) void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      sequence.current++;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [userID, load]);

  const accept = useCallback(
    async (invitation: OrgInvitation): Promise<ReplyOutcome> => {
      setBusyID(invitation.id);
      try {
        const result = await requestOrg(ACCEPT_TEAM_INVITATION(invitation.id));
        if (!result.ok) {
          if (!isUnknownOutcome(result)) {
            if (result.kind === "not-found" || result.kind === "conflict") void load();
            return { kind: "failed", message: inviteFailureMessage("accept", result) };
          }
          const items = await load();
          const next = await refetchOrgs();
          const verdict = reconcileAccept(
            items === null ? null : items.some((item) => item.id === invitation.id),
            next.error ? null : next.orgs.some((org) => org.id === invitation.organizationID),
          );
          if (verdict !== "joined") return { kind: "failed", message: reconcileFailureMessage(verdict) };
        }
        await Promise.all([load(), refetchOrgs(), refreshUserRef.current()]);
        return { kind: "joined", invitation };
      } finally {
        setBusyID(null);
      }
    },
    [load, refetchOrgs],
  );

  const decline = useCallback(
    async (invitation: OrgInvitation): Promise<ReplyOutcome> => {
      setBusyID(invitation.id);
      try {
        const result = await requestOrg(DECLINE_TEAM_INVITATION(invitation.id));
        await load();
        return result.ok ? { kind: "declined", invitation } : { kind: "failed", message: inviteFailureMessage("decline", result) };
      } finally {
        setBusyID(null);
      }
    },
    [load],
  );

  const value = useMemo<TeamInvitationsValue>(
    () => ({ state: inbox.state, invitations: inbox.items, busyID, refetch: load, accept, decline }),
    [inbox, busyID, load, accept, decline],
  );

  return <TeamInvitationsContext.Provider value={value}>{children}</TeamInvitationsContext.Provider>;
};
