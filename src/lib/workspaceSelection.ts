import type { NodeResponse } from "../types/api";
import type { Workspace, WorkspaceNode } from "../types/workspace";

export const WORKSPACE_STORAGE_PREFIX = "butteryai.workspace.";

export function sameWorkspaceID(a?: string | null, b?: string | null): boolean {
  return !!a && !!b && a.toLowerCase() === b.toLowerCase();
}

export interface WorkspaceSelection {
  selectedID?: string;
  lost: boolean;
}

export function pickWorkspace(workspaces: Workspace[], storedID: string | null | undefined, defaultID: string | undefined): WorkspaceSelection {
  const stored = storedID ? workspaces.find((workspace) => sameWorkspaceID(workspace.clusterID, storedID)) : undefined;
  if (stored) return { selectedID: stored.clusterID, lost: false };
  const fallback = workspaces.find((workspace) => sameWorkspaceID(workspace.clusterID, defaultID)) ?? workspaces[0];
  return { selectedID: fallback?.clusterID ?? defaultID, lost: !!storedID };
}

const UNRATED = { value: 0, status: "undefined" as const };
const UNRATED_GRADE = { overallScore: UNRATED, trust: UNRATED, bias: UNRATED, accuracy: UNRATED };

export function workspaceNodes(nodes: WorkspaceNode[]): NodeResponse[] {
  return nodes.map((node) => ({
    id: node.id,
    name: node.name,
    isOnline: node.isOnline ?? false,
    grade: node.grade ?? UNRATED_GRADE,
  }));
}
