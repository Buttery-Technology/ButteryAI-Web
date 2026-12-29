import type { OrgInvitation } from "../types/org";
import type { OrgResult } from "./orgRequest";

export type InviteAction = "accept" | "decline";
export type InviteInboxState = "loaded" | "needs-verification" | "signed-out" | "feature-off" | "unavailable";
export type OrgFailure = Extract<OrgResult<unknown>, { ok: false }>;
export type InviteSectionView = "hidden" | "loading" | "list" | "message";
export type AcceptReconciliation = "joined" | "not-confirmed" | "gone" | "unknown";

export const INVITE_COPY = {
  gone: "This invitation is no longer available, or it was sent to a different email address.",
  acceptNotConfirmed: "Joining the team didn't go through. You can try again.",
  acceptUnconfirmed: "We couldn't confirm whether you joined the team. Refresh to check.",
  sessionExpired: "Your session expired. Sign in again.",
  alreadyMember: "You're already on this team. Decline the invitation to clear it.",
  replyFailed: "Couldn't update the invitation. Refresh to check it, and ask the team owner to confirm a seat is free.",
  needsVerification:
    "Team invitations need a verified email. Sign in with Google using the invited address, or contact support to verify it. Then refresh.",
  signedOut: "Sign in again to view your team invitations.",
  unavailable: "Couldn't load team invitations. Try refreshing in a moment.",
} as const;

const ROLE_SUMMARIES = new Map<string, string>([
  ["viewer", "Read shared nodes, knowledge and workflows. No chat or editing by default."],
  ["member", "Chat and work with shared nodes, knowledge and workflows."],
  ["admin", "Manage teammates and shared resources. Billing stays with the owner."],
  ["owner", "Manage the organization and billing."],
]);

export const roleSummary = (role: string): string => ROLE_SUMMARIES.get(role) ?? "";

export function inviteInboxState(result: OrgResult<unknown>): InviteInboxState {
  if (result.ok) return "loaded";
  if (result.status === 401) return "signed-out";
  if (result.status === 403) return "needs-verification";
  if (result.kind === "feature-off") return "feature-off";
  return "unavailable";
}

export function inboxMessage(state: "loading" | InviteInboxState): string | null {
  if (state === "needs-verification") return INVITE_COPY.needsVerification;
  if (state === "signed-out") return INVITE_COPY.signedOut;
  if (state === "unavailable") return INVITE_COPY.unavailable;
  return null;
}

export function visibleInvitations(list: readonly OrgInvitation[] | undefined, now: number): OrgInvitation[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((invitation) => invitation.role !== "owner" && Date.parse(invitation.expiresAt) > now)
    .sort((a, b) => Date.parse(a.expiresAt) - Date.parse(b.expiresAt));
}

export function isUnknownOutcome(result: OrgResult<unknown>): boolean {
  if (result.ok) return false;
  return result.status === 0 || result.kind === "bad-response" || result.status === 408 || result.status === 429 || result.status >= 500;
}

export function reconcileAccept(stillListed: boolean | null, orgPresent: boolean | null): AcceptReconciliation {
  if (stillListed === null) return "unknown";
  if (stillListed) return "not-confirmed";
  if (orgPresent === null) return "unknown";
  return orgPresent ? "joined" : "gone";
}

export function reconcileFailureMessage(verdict: Exclude<AcceptReconciliation, "joined">): string {
  if (verdict === "not-confirmed") return INVITE_COPY.acceptNotConfirmed;
  if (verdict === "gone") return INVITE_COPY.gone;
  return INVITE_COPY.acceptUnconfirmed;
}

export function inviteFailureMessage(action: InviteAction, failure: OrgFailure): string {
  if (failure.code === "TIER_LIMIT_EXCEEDED") return failure.message;
  if (failure.status === 401) return INVITE_COPY.sessionExpired;
  if (failure.status === 404) return INVITE_COPY.gone;
  if (action === "accept" && failure.status === 409) return INVITE_COPY.alreadyMember;
  return INVITE_COPY.replyFailed;
}

export const invitationBannerText = (count: number): string =>
  count === 1 ? "You have 1 team invitation." : `You have ${count} team invitations.`;

export const joinConfirmMessage = (organizationName: string): string =>
  `This uses a seat and switches your active Workspace to ${organizationName}.`;

export const joinedMessage = (organizationName: string, roleLabel: string): string =>
  `Joined ${organizationName} as ${roleLabel}. If you don't see shared Workspaces or knowledge yet, ask the team owner what's been shared with you.`;

export const declinedMessage = (organizationName: string): string => `Declined the invitation to ${organizationName}.`;

export function inviteSectionView(
  state: "loading" | InviteInboxState,
  count: number,
  hasTeam: boolean,
  hasNotice: boolean,
): InviteSectionView {
  if (state === "feature-off") return "hidden";
  if (state === "loading") return hasTeam ? "hidden" : "loading";
  if (state === "loaded") return count > 0 || hasNotice ? "list" : "hidden";
  return hasTeam ? "hidden" : "message";
}
