import type { ClusterRole, Workspace, WorkspaceInvite } from "../types/workspace";
import { can } from "./teamAccess";

export const CLUSTER_ROLES: readonly ClusterRole[] = ["none", "basic", "editor", "admin"];
export const INVITE_ROLES: readonly ClusterRole[] = ["basic", "editor", "admin"];

const ROLE_LABELS: Record<ClusterRole, string> = { none: "None", basic: "Basic", editor: "Editor", admin: "Admin" };
const ROLE_RANK: Record<ClusterRole, number> = { none: 0, basic: 1, editor: 2, admin: 3 };

export const NO_WORKSPACE_TITLE = "No Workspace Yet";
export const NO_WORKSPACE_BODY = "A Workspace is your private space for AI, knowledge, and team. Create one or join an existing one.";
export const WORKSPACE_UNAVAILABLE = "This workspace is no longer available. It may have been removed, or you may have lost access.";
export const READ_ONLY_NOTE = "You have read-only access to this workspace.";
export const MEMBERS_UNAVAILABLE = "Members aren't available for this workspace.";
export const DELETE_WORKSPACE_NOTE = "Deleting a workspace can't be undone.";
export const COPY_FAILED = "Couldn't copy the code. Select it and copy it manually.";

export function roleOptionLabel(role: string): string {
  return role in ROLE_LABELS ? ROLE_LABELS[role as ClusterRole] : role;
}

export function isClusterRole(value: unknown): value is ClusterRole {
  return typeof value === "string" && value in ROLE_RANK;
}

export function roleAtLeast(role: ClusterRole | null, minimum: ClusterRole): boolean {
  return role !== null && ROLE_RANK[role] >= ROLE_RANK[minimum];
}

export function findWorkspace(list: readonly Workspace[], requestedID: string | undefined, fallbackID: string | undefined): Workspace | null {
  const same = (a: string | undefined, b: string | undefined) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
  if (requestedID) return list.find((workspace) => same(workspace.clusterID, requestedID)) ?? null;
  return list.find((workspace) => same(workspace.clusterID, fallbackID)) ?? list[0] ?? null;
}

export function parseClusterPermissions(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (Array.isArray(raw)) {
    const pairs = raw.length > 0 && raw.every((item) => Array.isArray(item) && item.length === 2);
    if (pairs) {
      for (const [key, value] of raw as unknown[][]) if (typeof key === "string" && typeof value === "string") out[key] = value;
    } else {
      for (let index = 0; index + 1 < raw.length; index += 2) {
        const key = raw[index];
        const value = raw[index + 1];
        if (typeof key === "string" && typeof value === "string") out[key] = value;
      }
    }
    return out;
  }
  if (raw && typeof raw === "object") {
    for (const [key, value] of Object.entries(raw)) if (typeof value === "string") out[key] = value;
  }
  return out;
}

export function isReadOnlyView(permissions: unknown): boolean {
  const level = parseClusterPermissions(permissions)["cluster"];
  return level === "none" || level === "readOnly";
}

export function isOrgScoped(workspace: Pick<Workspace, "organizationID">, primaryOrganizationID: string | undefined, orgPermissions: readonly string[]): boolean {
  return !!workspace.organizationID && workspace.organizationID.toLowerCase() === primaryOrganizationID?.toLowerCase() && orgPermissions.length > 0;
}

export interface WorkspaceCaps {
  readOnly: boolean;
  canRename: boolean;
  canManageMembers: boolean;
  canDelete: boolean;
}

export function workspaceCaps(input: {
  permissions: unknown;
  memberRole: ClusterRole | null;
  orgScoped: boolean;
  orgPermissions: readonly string[];
}): WorkspaceCaps {
  const readOnly = isReadOnlyView(input.permissions);
  const orgAllows = (key: string) => !input.orgScoped || can(input.orgPermissions, key);
  return {
    readOnly,
    canRename: !readOnly && roleAtLeast(input.memberRole, "editor") && orgAllows("node.edit"),
    canManageMembers: !readOnly && roleAtLeast(input.memberRole, "admin") && orgAllows("members.manage"),
    canDelete: !readOnly && roleAtLeast(input.memberRole, "admin") && orgAllows("node.delete"),
  };
}

export function canCreateWorkspaces(orgPermissions: readonly string[]): boolean {
  return orgPermissions.length === 0 || can(orgPermissions, "node.create");
}

export function nodeSummary(workspace: Pick<Workspace, "nodes">): string {
  const total = workspace.nodes?.length ?? 0;
  if (total === 0) return "No nodes";
  const online = workspace.nodes.filter((node) => node.isOnline).length;
  return `${total} ${total === 1 ? "node" : "nodes"} · ${online}/${total} online`;
}

export function modeLabel(mode: string | undefined): string {
  if (!mode) return "";
  return mode.charAt(0).toUpperCase() + mode.slice(1);
}

export function canRenameTo(current: string, next: string): boolean {
  const trimmed = next.trim();
  return trimmed.length > 0 && trimmed !== current;
}

export type InviteState = "active" | "revoked" | "expired" | "used up";

export function inviteState(invite: Pick<WorkspaceInvite, "revokedAt" | "expiresAt" | "maxUses" | "useCount">, now: Date): InviteState {
  if (invite.revokedAt) return "revoked";
  if (invite.expiresAt) {
    const expires = new Date(invite.expiresAt).getTime();
    if (!Number.isNaN(expires) && expires <= now.getTime()) return "expired";
  }
  if (invite.maxUses != null && invite.useCount >= invite.maxUses) return "used up";
  return "active";
}

export function inviteUses(invite: Pick<WorkspaceInvite, "maxUses" | "useCount">): string {
  if (invite.maxUses != null) return `${invite.useCount} of ${invite.maxUses} uses`;
  return invite.useCount === 1 ? "1 use" : `${invite.useCount} uses`;
}

export type InviteBodyResult =
  | { ok: true; body: { role: ClusterRole; maxUses?: number; expiresInHours?: number } }
  | { ok: false; error: string };

function positiveInteger(text: string): number | null | undefined {
  const trimmed = text.trim();
  if (trimmed === "") return undefined;
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return value >= 1 && Number.isSafeInteger(value) ? value : null;
}

export function inviteBody(role: ClusterRole, maxUsesText: string, hoursText: string): InviteBodyResult {
  const maxUses = positiveInteger(maxUsesText);
  if (maxUses === null) return { ok: false, error: "Max uses must be a whole number of 1 or more." };
  const hours = positiveInteger(hoursText);
  if (hours === null) return { ok: false, error: "Expiry must be a whole number of hours, 1 or more." };
  return {
    ok: true,
    body: { role, ...(maxUses !== undefined ? { maxUses } : {}), ...(hours !== undefined ? { expiresInHours: hours } : {}) },
  };
}

export function canJoinWorkspace(code: string, busy: boolean): boolean {
  return !busy && code.trim().length > 0;
}
