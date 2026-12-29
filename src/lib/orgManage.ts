import type { OrgMember, OrganizationSummary } from "../types/org";
import type { OrgAccess } from "../types/workspace";

export const ORG_ACCESS_OPTIONS: readonly { value: OrgAccess; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "public", label: "Public" },
  { value: "restricted", label: "Restricted" },
  { value: "private", label: "Private" },
];

export const DEFAULT_ORG_ACCESS: OrgAccess = "restricted";
export const ACCESS_HINT = "Controls discoverability and join behavior. Can be changed later.";
export const ORGS_HELP = "Organizations you belong to. Create one to invite teammates or share billing.";
export const NO_TEAM_TITLE = "No Team Yet";
export const NO_TEAM_BODY = "Create a team to invite people, give them roles, and share individual items with specific members.";
export const NO_ELIGIBLE_MEMBERS = "No eligible members. Invite someone to the org first.";

export function accessLabel(access: string | undefined): string {
  const match = ORG_ACCESS_OPTIONS.find((option) => option.value === access);
  if (match) return match.label;
  return access ? access.charAt(0).toUpperCase() + access.slice(1) : "";
}

export function normalizeAccess(access: string | undefined): OrgAccess {
  return ORG_ACCESS_OPTIONS.find((option) => option.value === access)?.value ?? DEFAULT_ORG_ACCESS;
}

export function memberCountLabel(count: number | undefined): string {
  const value = count ?? 0;
  return value === 1 ? "1 member" : `${value} members`;
}

export function canCreateOrg(name: string): boolean {
  return name.trim().length > 0;
}

export function createOrgBody(name: string, access: OrgAccess): { name: string; access: OrgAccess } {
  return { name: name.trim(), access };
}

export function orgChanges(org: Pick<OrganizationSummary, "name" | "access">, name: string, access: OrgAccess): { name?: string; access?: OrgAccess } {
  const changes: { name?: string; access?: OrgAccess } = {};
  const trimmed = name.trim();
  if (trimmed !== org.name) changes.name = trimmed;
  if (access !== normalizeAccess(org.access)) changes.access = access;
  return changes;
}

export function canSaveOrg(org: Pick<OrganizationSummary, "name" | "access">, name: string, access: OrgAccess): boolean {
  if (!canCreateOrg(name)) return false;
  return Object.keys(orgChanges(org, name, access)).length > 0;
}

export function canEditOrg(role: string): boolean {
  return role === "owner" || role === "admin";
}

export function isOrgOwner(role: string): boolean {
  return role === "owner";
}

export function transferCandidates(members: readonly OrgMember[], userID: string): OrgMember[] {
  return members.filter((member) => member.role !== "owner" && member.id !== userID);
}

export function transferPrompt(orgName: string): string {
  return `Pick the member who should become the new owner of ${orgName}. You'll be demoted to admin in the same step.`;
}

export function deleteTitle(orgName: string): string {
  return `Delete ${orgName}?`;
}

export const DELETE_MESSAGE = "This cancels any active subscription on the org and clears the active context for every member. This can't be undone.";
