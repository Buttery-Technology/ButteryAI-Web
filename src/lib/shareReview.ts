import type { KnowledgeReview, KnowledgeReviewDecisionBody, KnowledgeReviewKind, KnowledgeShareReviewContent } from "../types/knowledge";

export type ContentState =
  | { status: "idle" | "loading" }
  | { status: "ready"; content: KnowledgeShareReviewContent }
  | { status: "failed"; message: string };

export const SHARE_STALE_TEXT = "This share changed. Reopen it to review the latest version.";
export const SHARE_WITHDRAWN_TEXT = "The sharer withdrew this.";

export function isShareReview(r: Pick<KnowledgeReview, "kind">): boolean {
  return r.kind === "share" || r.kind === "update";
}

export function shareDecisionBody(decision: "approve" | "reject", revision: number): KnowledgeReviewDecisionBody {
  return { decision, revision };
}

export function shareNotice(stale: boolean, saveError?: string): string | undefined {
  return stale ? SHARE_STALE_TEXT : saveError;
}

export function shareKindLabel(kind: KnowledgeReviewKind): "New share" | "Share update" {
  return kind === "update" ? "Share update" : "New share";
}

export function sizeLabel(bytes: number): string {
  if (bytes < 1024) return "<1 KB";
  const kilobytes = Math.round(bytes / 1024);
  return kilobytes < 1024 ? `${kilobytes} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function canDecideShare(r: Pick<KnowledgeReview, "kind" | "state" | "revision">, content: ContentState): boolean {
  return isShareReview(r) && r.state !== "withdrawn" && content.status === "ready" && content.content.revision === r.revision;
}

// Keyed by both revisions so a server that keeps disagreeing with itself is reloaded once, not forever.
export function outdatedShareKey(r: Pick<KnowledgeReview, "id" | "kind" | "state" | "revision">, content: ContentState): string | null {
  if (!isShareReview(r) || r.state === "withdrawn" || content.status !== "ready") return null;
  return content.content.revision === r.revision ? null : `${r.id}:${r.revision}:${content.content.revision}`;
}

export function isStaleRevision(result: { status: number; code?: string }): boolean {
  return result.status === 409 && result.code === "STALE_REVISION";
}
