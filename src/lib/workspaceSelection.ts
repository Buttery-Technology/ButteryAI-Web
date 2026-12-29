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

export function workspaceNodes(nodes: WorkspaceNode[]): NodeResponse[] {
  const unrated = { value: 0, status: "undefined" as const };
  return nodes.map((node) => ({
    id: node.id,
    name: node.name,
    isOnline: node.isOnline ?? false,
    grade: { overallScore: unrated, trust: unrated, bias: unrated, accuracy: unrated },
  }));
}
