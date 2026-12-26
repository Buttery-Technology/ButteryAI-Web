import type { BuiltInRole, ResourceType } from "../lib/teamAccess";

export type OrgRole = BuiltInRole;
export type { ResourceType };

export interface OrganizationSummary {
  id: string;
  name: string;
  access?: string;
  memberCount?: number;
  createdAt?: string;
  isPersonal?: boolean;
}

export interface OrganizationListResponse {
  organizations: OrganizationSummary[];
  total: number;
}

export interface OrgPermissionsMe {
  organizationID: string;
  role: string;
  permissions: string[];
  isPersonal: boolean;
  customRolesEnabled?: boolean;
}

export interface OrgMember {
  id: string;
  name: string;
  email: string;
  role: string;
  customRoleID?: string | null;
  customRoleName?: string | null;
  joinedAt?: string | null;
  permissions?: string[] | null;
  subscriptionTier?: string | null;
}

export interface OrgMemberListResponse {
  members: OrgMember[];
  total: number;
}

export interface OrgCustomRole {
  id: string;
  organizationID: string;
  name: string;
  permissions: string[];
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface OrgCustomRoleListResponse {
  roles: OrgCustomRole[];
}

export interface ResourceGrant {
  id: string;
  userID: string;
  userName?: string | null;
  resourceType: string;
  resourceID: string;
  permission: string;
  grantedBy?: string | null;
  grantedAt?: string | null;
}

export interface ResourceGrantListResponse {
  grants: ResourceGrant[];
}

export interface OrgGrant extends ResourceGrant {
  userEmail?: string | null;
  resourceName?: string | null;
  grantedByName?: string | null;
}

export interface OrgGrantListResponse {
  grants: OrgGrant[];
  total: number;
}

export interface GrantableResource {
  id: string;
  name: string;
}

export interface GrantableResourceListResponse {
  items: GrantableResource[];
  total: number;
}

export interface OrgSeats {
  used: number;
  pending: number;
  cap?: number | null;
  available?: number | null;
  planTier: string;
  quantity?: number | null;
}

export interface OrgInvitation {
  id: string;
  organizationID: string;
  organizationName: string;
  email: string;
  role: string;
  expiresAt: string;
}

export interface OrgInvitationListResponse {
  invitations: OrgInvitation[];
}

export interface UserLookupResponse {
  id: string;
  name: string;
}
