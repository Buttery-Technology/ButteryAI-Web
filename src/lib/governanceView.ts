import type { KnowledgeReview, KnowledgeReviewDecision, KnowledgeReviewDecisionBody } from "../types/knowledge";

export const APPROVALS_UNAVAILABLE_TITLE = "Unavailable";
export const APPROVALS_UNAVAILABLE_TEXT = "Approval requests are managed by your workspace.";

export function approvalsSummary(loaded: number, total: number): string {
  return `${loaded} of ${total} pending request${total === 1 ? "" : "s"}`;
}

export function approvalResource(request: { tool: string; action: string; target?: string }): { title: string; target?: string } {
  const title = [request.tool, request.action].map((part) => part.trim()).filter(Boolean).join(" · ");
  const target = request.target?.trim();
  return target ? { title, target } : { title };
}

export function requesterLabel(requesterID: string, currentUserID: string | undefined): string {
  if (currentUserID && requesterID.toLowerCase() === currentUserID.toLowerCase()) return "You";
  return requesterID.length > 8 ? requesterID.slice(0, 8) : requesterID;
}

export function requestedByText(names: readonly string[], count: number): string {
  const clean = names.map((name) => name.trim()).filter(Boolean);
  const total = Math.max(count, clean.length);
  if (total <= 0) return "";
  if (total === 1) return clean.length === 1 ? `Requested by ${clean[0]}` : "Requested by 1 person";
  return clean.length ? `Requested by ${total} people: ${clean.join(", ")}` : `Requested by ${total} people`;
}

export function reviewDecisionBody(decision: KnowledgeReviewDecision, text?: string): KnowledgeReviewDecisionBody {
  const edited = text?.trim();
  if ((decision === "approveEdited" || decision === "replace") && edited) return { decision, editedText: edited };
  return { decision };
}

export function reviewEditorSeed(review: Pick<KnowledgeReview, "claim" | "correctionTexts">, decision: "approveEdited" | "replace"): string {
  return decision === "approveEdited" ? review.claim : review.correctionTexts[0] ?? "";
}

export function canReplace(review: Pick<KnowledgeReview, "kind" | "companyKnowledge">): boolean {
  return review.kind === "dispute" && review.companyKnowledge != null;
}

export const REVIEW_SAVE_ERROR = "Couldn't save your decision. Try again.";
export const REVIEW_ALREADY_DECIDED = "This review was already decided.";
