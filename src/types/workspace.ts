import type { GradeResponse } from "./api";

export type ClusterAccess = "open" | "public" | "restricted" | "private";
export type ClusterRole = "none" | "basic" | "editor" | "admin";
export type OrgAccess = ClusterAccess;

export interface WorkspaceNode {
  id: string;
  name: string;
  isOnline?: boolean;
  aiModelName?: string;
  grade?: GradeResponse;
}

export interface Workspace {
  clusterID: string;
  name: string;
  nodes: WorkspaceNode[];
  permissions?: unknown;
  deploymentMode?: string;
  ownerID?: string;
  organizationID?: string;
}

export interface WorkspaceListResponse {
  clusters: Workspace[];
  total: number;
}

export interface WorkspaceMember {
  userID: string;
  name: string;
  email: string;
  role: ClusterRole;
  isDefault: boolean;
  order: number;
  joinedAt?: string;
}

export interface WorkspaceMemberListResponse {
  members: WorkspaceMember[];
  total: number;
}

export interface WorkspaceInvite {
  id: string;
  code: string;
  clusterID: string;
  clusterName?: string;
  role: ClusterRole;
  maxUses?: number;
  useCount: number;
  expiresAt?: string;
  revokedAt?: string;
  createdAt?: string;
}

export interface WorkspaceInviteListResponse {
  invites: WorkspaceInvite[];
  total: number;
}
