export interface TeamContext {
  orgID: string;
  userID: string;
  role: string;
  permissions: string[];
  canManageMembers: boolean;
  canManageRoles: boolean;
  customRolesEnabled: boolean;
}

export type TeamTabID = "members" | "roles" | "access" | "invitations" | "organizations";

export interface Notice {
  tone: "ok" | "error";
  text: string;
}
