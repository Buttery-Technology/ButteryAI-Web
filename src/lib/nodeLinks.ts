export interface LinkOutcome {
  id: string;
  name: string;
  ok: boolean;
  message?: string;
}

export interface LinkFailure {
  id: string;
  name: string;
  message: string;
}

export const LINK_ALREADY_LINKED = "Knowledge item is already linked to this node.";

export const nodeKnowledgePath = (nodeID: string, knowledgeID: string): string =>
  `/nodes/${encodeURIComponent(nodeID)}/knowledge/${encodeURIComponent(knowledgeID)}`;

export function isAlreadyLinked(status: number, message: string): boolean {
  return status === 409 && message === LINK_ALREADY_LINKED;
}

export function summarizeLinks(outcomes: LinkOutcome[]): { linked: string[]; failed: LinkFailure[] } {
  const linked: string[] = [];
  const failed: LinkFailure[] = [];
  for (const outcome of outcomes) {
    if (outcome.ok) linked.push(outcome.id);
    else failed.push({ id: outcome.id, name: outcome.name, message: outcome.message?.trim() || "Couldn\u2019t link this item." });
  }
  return { linked, failed };
}

export function linkFailureHeading(count: number): string {
  return count === 1 ? "1 item couldn\u2019t be linked." : `${count} items couldn\u2019t be linked.`;
}

export function linkFailureLine(failure: LinkFailure): string {
  return `${failure.name}: ${failure.message}`;
}

export function saveButtonLabel(selected: number, isSaving: boolean): string {
  if (isSaving) return "Saving\u2026";
  return selected > 0 ? "Save and finish" : "Finish";
}
