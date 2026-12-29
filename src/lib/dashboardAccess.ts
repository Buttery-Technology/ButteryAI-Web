export function orgCan(permissions: readonly string[] | undefined, key: string): boolean {
  return permissions === undefined || permissions.includes(key);
}

export function isOwnerOrAdmin(role: string | undefined): boolean {
  return !role || role === "owner" || role === "admin";
}

export type GovernanceTabID = "approvals" | "reviews" | "errors";

export const GOVERNANCE_TAB_LABELS: Record<GovernanceTabID, string> = {
  approvals: "Approval Requests",
  reviews: "Knowledge reviews",
  errors: "Error lookup",
};

export interface GovernanceAccessInput {
  permissions: readonly string[] | undefined;
  role: string | undefined;
  hasPrimaryOrg: boolean;
  isPersonalOrg: boolean | undefined;
}

export function governanceTabs(input: GovernanceAccessInput): GovernanceTabID[] {
  const tabs: GovernanceTabID[] = [];
  if (orgCan(input.permissions, "governance.approve")) tabs.push("approvals");
  if (input.hasPrimaryOrg && input.isPersonalOrg === false && orgCan(input.permissions, "knowledge.approve")) tabs.push("reviews");
  if (isOwnerOrAdmin(input.role)) tabs.push("errors");
  return tabs;
}
