import type { NetworkInfo } from "../types/api";

export type NodeTab = "overview" | "settings";
export type NodeRoute = { kind: "root" } | { kind: "legacy" } | { kind: "node"; nodeID: string };
export interface LoadFailureCopy {
  title: string;
  body: string;
  canRetry: boolean;
}

const NODE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isNodeID = (value: unknown): value is string => typeof value === "string" && NODE_ID.test(value);

export const nodePath = (id: string, tab: NodeTab = "overview") => `/node/${encodeURIComponent(id)}/${tab}`;

export const sameNodeID = (a?: string | null, b?: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

export function parseNodeRoute(pathname: string): NodeRoute {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length < 2) return { kind: "root" };
  return isNodeID(segments[1]) ? { kind: "node", nodeID: segments[1] } : { kind: "legacy" };
}

export function createdNodeID(body: unknown): string | null {
  const id = body && typeof body === "object" ? (body as { id?: unknown }).id : undefined;
  return isNodeID(id) ? id : null;
}

export function nodeLoadFailure(kind: string): LoadFailureCopy {
  switch (kind) {
    case "not-found":
    case "invalid":
      return { title: "Node not found", body: "This node doesn't exist, or you don't have access to it.", canRetry: false };
    case "forbidden":
      return { title: "No access to this node", body: "Ask the node's owner to share it with you.", canRetry: false };
    case "unauthenticated":
      return { title: "Session expired", body: "Sign in again to view this node.", canRetry: false };
    case "network":
      return { title: "Can't reach the server", body: "Check your connection and try again.", canRetry: true };
    default:
      return { title: "Couldn't load this node", body: "Something went wrong. Try again.", canRetry: true };
  }
}

export function nodeFailureDisplay(kind: string | null | undefined, hasNode: boolean): "page" | "inline" | null {
  if (!kind) return null;
  return hasNode && (kind === "forbidden" || nodeLoadFailure(kind).canRetry) ? "inline" : "page";
}

export function nodeInlineFailure(kind: string): LoadFailureCopy {
  if (kind === "forbidden") {
    return { title: "Only the owner sees this node's details", body: "Its scores, cards and settings are visible to the node's owner.", canRetry: false };
  }
  return nodeLoadFailure(kind);
}

export interface NodeClusterMatch {
  clusterID: string;
  connectionInfo?: NetworkInfo;
}

export function clusterForNode(body: unknown, nodeID: string): NodeClusterMatch | null {
  const clusters = body && typeof body === "object" ? (body as { clusters?: unknown }).clusters : undefined;
  if (!Array.isArray(clusters)) return null;
  for (const cluster of clusters) {
    if (!cluster || typeof cluster !== "object") continue;
    const { clusterID, nodes, connectionInfo } = cluster as { clusterID?: unknown; nodes?: unknown; connectionInfo?: NetworkInfo };
    if (typeof clusterID !== "string" || !Array.isArray(nodes)) continue;
    if (nodes.some((node) => node && typeof node === "object" && sameNodeID((node as { id?: string }).id, nodeID))) {
      return connectionInfo ? { clusterID, connectionInfo } : { clusterID };
    }
  }
  return null;
}
