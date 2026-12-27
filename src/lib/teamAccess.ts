export type BuiltInRole = "owner" | "admin" | "member" | "viewer";
export type ResourceType = "node" | "knowledge" | "skill" | "workflow";
export type PermissionCategory = "Nodes" | "Knowledge" | "Skills" | "Chat" | "Audit" | "Workflows" | "Administration";

export interface OrgPermissionInfo {
  key: string;
  label: string;
  category: PermissionCategory;
}

export interface PermissionGroup {
  category: string;
  permissions: { key: string; label: string }[];
}

export const PERMISSION_CATEGORIES: readonly PermissionCategory[] = [
  "Nodes",
  "Knowledge",
  "Skills",
  "Chat",
  "Audit",
  "Workflows",
  "Administration",
];

export const ORG_PERMISSIONS: readonly OrgPermissionInfo[] = [
  { key: "node.view", label: "View nodes", category: "Nodes" },
  { key: "node.interact", label: "Interact with nodes", category: "Nodes" },
  { key: "node.edit", label: "Edit nodes", category: "Nodes" },
  { key: "node.create", label: "Create nodes", category: "Nodes" },
  { key: "node.delete", label: "Delete nodes", category: "Nodes" },
  { key: "knowledge.view", label: "View knowledge", category: "Knowledge" },
  { key: "knowledge.create", label: "Add knowledge", category: "Knowledge" },
  { key: "knowledge.edit", label: "Edit knowledge", category: "Knowledge" },
  { key: "knowledge.delete", label: "Delete knowledge", category: "Knowledge" },
  { key: "knowledge.approve", label: "Approve company knowledge", category: "Knowledge" },
  { key: "skill.view", label: "View skills", category: "Skills" },
  { key: "skill.create", label: "Add skills", category: "Skills" },
  { key: "skill.edit", label: "Edit skills", category: "Skills" },
  { key: "skill.delete", label: "Delete skills", category: "Skills" },
  { key: "chat", label: "Use chat", category: "Chat" },
  { key: "audit.view", label: "View audit log", category: "Audit" },
  { key: "audit.manage", label: "View governance audit trail", category: "Audit" },
  { key: "governance.approve", label: "Approve governance requests", category: "Audit" },
  { key: "workflow.view", label: "View workflows", category: "Workflows" },
  { key: "workflow.create", label: "Create workflows", category: "Workflows" },
  { key: "workflow.edit", label: "Edit workflows", category: "Workflows" },
  { key: "workflow.delete", label: "Delete workflows", category: "Workflows" },
  { key: "members.manage", label: "Manage members", category: "Administration" },
  { key: "roles.manage", label: "Manage custom roles", category: "Administration" },
  { key: "org.manage", label: "Manage organization", category: "Administration" },
  { key: "billing.manage", label: "Manage billing", category: "Administration" },
];

const PERMISSION_INFO = new Map(ORG_PERMISSIONS.map((p) => [p.key, p]));
const ALL_KEYS = ORG_PERMISSIONS.map((p) => p.key);

export const OWNER_ONLY_KEYS: readonly string[] = ["org.manage", "billing.manage"];

export const BUILT_IN_ROLE_ORDER: readonly BuiltInRole[] = ["owner", "admin", "member", "viewer"];

export const BUILT_IN_ROLE_LABELS: Record<BuiltInRole, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
  viewer: "Viewer",
};

export const BUILT_IN_ROLES: Record<BuiltInRole, readonly string[]> = {
  owner: ALL_KEYS,
  admin: ALL_KEYS.filter((k) => !OWNER_ONLY_KEYS.includes(k)),
  member: [
    "node.view",
    "node.interact",
    "node.edit",
    "node.create",
    "knowledge.view",
    "knowledge.create",
    "knowledge.edit",
    "skill.view",
    "skill.create",
    "skill.edit",
    "chat",
    "audit.view",
    "workflow.view",
    "workflow.create",
    "workflow.edit",
  ],
  viewer: ["node.view", "knowledge.view", "skill.view", "audit.view", "workflow.view"],
};

export const RESOURCE_TYPES: readonly ResourceType[] = ["node", "knowledge", "skill", "workflow"];

export const RESOURCE_TYPE_LABELS: Record<ResourceType, { singular: string; plural: string }> = {
  node: { singular: "Node", plural: "Nodes" },
  knowledge: { singular: "Knowledge", plural: "Knowledge" },
  skill: { singular: "Skill", plural: "Skills" },
  workflow: { singular: "Workflow", plural: "Workflows" },
};

export const EFFECTIVE_GRANTS: Record<ResourceType, readonly string[]> = {
  node: ["node.view", "node.interact", "node.edit", "node.delete"],
  skill: ["skill.edit", "skill.delete"],
  knowledge: ["knowledge.view"],
  workflow: ["workflow.view"],
};

export function isBuiltInRole(value: unknown): value is BuiltInRole {
  return typeof value === "string" && (BUILT_IN_ROLE_ORDER as readonly string[]).includes(value);
}

export function isResourceType(value: unknown): value is ResourceType {
  return typeof value === "string" && (RESOURCE_TYPES as readonly string[]).includes(value);
}

export function permissionLabel(key: string): string {
  return PERMISSION_INFO.get(key)?.label ?? key;
}

export function permissionCategory(key: string): string {
  return PERMISSION_INFO.get(key)?.category ?? "Other";
}

export function groupPermissions(keys: readonly string[]): PermissionGroup[] {
  const wanted = new Set(keys);
  const groups: PermissionGroup[] = [];
  for (const category of PERMISSION_CATEGORIES) {
    const permissions = ORG_PERMISSIONS.filter((p) => p.category === category && wanted.has(p.key)).map((p) => ({
      key: p.key,
      label: p.label,
    }));
    if (permissions.length > 0) groups.push({ category, permissions });
  }
  const unknown = [...wanted].filter((k) => !PERMISSION_INFO.has(k)).sort();
  if (unknown.length > 0) groups.push({ category: "Other", permissions: unknown.map((key) => ({ key, label: key })) });
  return groups;
}

export function roleLabel(role: string): string {
  return isBuiltInRole(role) ? BUILT_IN_ROLE_LABELS[role] : role;
}

/** Keys a caller may put in a custom role: their own permissions minus the owner-only keys. */
export function editorPermissionKeys(callerPermissions: readonly string[]): string[] {
  const held = new Set(callerPermissions);
  const known = ALL_KEYS.filter((k) => held.has(k) && !OWNER_ONLY_KEYS.includes(k));
  const unknown = [...held].filter((k) => !PERMISSION_INFO.has(k) && !OWNER_ONLY_KEYS.includes(k)).sort();
  return [...known, ...unknown];
}

export function can(permissions: readonly string[] | undefined, key: string): boolean {
  return !!permissions && permissions.includes(key);
}

export function assignableRoles(callerRole: string): BuiltInRole[] {
  return callerRole === "owner" ? ["admin", "member", "viewer"] : ["member", "viewer"];
}

export function canEditMember(callerRole: string, targetRole: string, isSelf: boolean): boolean {
  if (isSelf || targetRole === "owner") return false;
  if (targetRole === "admin") return callerRole === "owner";
  return true;
}

export function canAssignCustomRole(
  callerRole: string,
  callerPermissions: readonly string[],
  rolePermissions: readonly string[],
): boolean {
  if (callerRole === "owner") return true;
  const held = new Set(callerPermissions);
  return rolePermissions.every((k) => held.has(k));
}

export function customRoleAllowed(role: string): boolean {
  return role === "member" || role === "viewer";
}

export interface MemberUpdateBody {
  role: string;
  customRoleID?: string;
}

export function memberUpdateBody(role: string, customRoleID?: string | null): MemberUpdateBody {
  const body: MemberUpdateBody = { role };
  if (customRoleAllowed(role) && customRoleID) body.customRoleID = customRoleID;
  return body;
}

export interface BaselineMember {
  role: string;
  customRoleID?: string | null;
  permissions?: readonly string[] | null;
}

export interface BaselineRole {
  id: string;
  permissions: readonly string[];
}

/** Permissions the member already has from their role, before any per-resource grant. */
export function memberBaseline(member: BaselineMember, customRoles: readonly BaselineRole[]): Set<string> {
  if (member.permissions && member.permissions.length > 0) return new Set(member.permissions);
  if (member.customRoleID && customRoleAllowed(member.role)) {
    const custom = customRoles.find((r) => r.id === member.customRoleID);
    if (custom) return new Set(custom.permissions);
  }
  return new Set(isBuiltInRole(member.role) ? BUILT_IN_ROLES[member.role] : []);
}

export interface GrantChoice {
  key: string;
  label: string;
  included: boolean;
  blockedReason: string | null;
}

export function grantChoices(type: ResourceType, baseline: ReadonlySet<string>): GrantChoice[] {
  return EFFECTIVE_GRANTS[type].map((key) => ({
    key,
    label: permissionLabel(key),
    included: baseline.has(key),
    blockedReason: key === "node.interact" && !baseline.has("chat") ? `Needs ${permissionLabel("chat")}` : null,
  }));
}

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmpty(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

/** Reads {error:{message}}, {error:{code,message}}, {error:"text"}, {message}, {reason} or a bare string. */
export function readErrorMessage(body: unknown, fallback: string): string {
  if (typeof body === "string") return nonEmpty(body) ?? fallback;
  if (!isRecord(body)) return fallback;
  const error = body.error;
  if (typeof error === "string") return nonEmpty(error) ?? fallback;
  if (isRecord(error)) {
    const message = nonEmpty(error.message);
    if (message) return message;
  }
  return nonEmpty(body.message) ?? nonEmpty(body.reason) ?? fallback;
}

export function readErrorCode(body: unknown): string | undefined {
  if (!isRecord(body) || !isRecord(body.error)) return undefined;
  return nonEmpty(body.error.code);
}

export type OrgErrorKind =
  | "unauthenticated"
  | "forbidden"
  | "enterprise-required"
  | "tier-limit"
  | "feature-off"
  | "not-found"
  | "conflict"
  | "invalid"
  | "rate-limited"
  | "network"
  | "server"
  | "bad-response"
  | "unknown";

export function classifyOrgError(status: number, body: unknown, context?: "invitations"): OrgErrorKind {
  if (status === 0) return "network";
  if (readErrorCode(body) === "TIER_LIMIT_EXCEEDED") return "tier-limit";
  if (status === 401) return "unauthenticated";
  if (status === 403) return /enterprise/i.test(readErrorMessage(body, "")) ? "enterprise-required" : "forbidden";
  if (status === 404) return context === "invitations" ? "feature-off" : "not-found";
  if (status === 409) return "conflict";
  if (status === 429) return "rate-limited";
  if (status === 400 || status === 415 || status === 422) return "invalid";
  if (status >= 500) return "server";
  return "unknown";
}

export function defaultErrorMessage(kind: OrgErrorKind): string {
  switch (kind) {
    case "network":
      return "Couldn't reach the server. Check your connection and try again.";
    case "unauthenticated":
      return "Your session has expired. Sign in again.";
    case "forbidden":
      return "You don't have permission to do that.";
    case "enterprise-required":
      return "This needs an Enterprise plan.";
    case "tier-limit":
      return "Your plan's limit has been reached.";
    case "feature-off":
      return "This isn't available yet.";
    case "not-found":
      return "That wasn't found.";
    case "conflict":
      return "That conflicts with the current state. Refresh and try again.";
    case "rate-limited":
      return "Too many requests. Try again shortly.";
    case "server":
      return "The server hit an error. Try again.";
    case "bad-response":
      return "The server sent an unexpected response.";
    case "invalid":
      return "That request wasn't accepted.";
    default:
      return "Something went wrong.";
  }
}
