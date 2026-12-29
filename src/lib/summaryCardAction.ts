import type { KeyboardEvent } from "react";
import { isNodeID, nodePath } from "./nodeRoute";
import { onboardingCardPath } from "./workspaceSetup";

export type SummaryCardAction =
  | { kind: "navigate"; path: string }
  | { kind: "external"; url: string }
  | { kind: "sheet"; target: string };

const WEB_PATHS: Record<string, string> = {
  "/knowledge": "/dashboard/intelligence",
  "/grades": "/dashboard/intelligence",
  "/settings/subscription": "/pricing",
};

export function webPathForCardTarget(target: string): string | null {
  const mapped = WEB_PATHS[target];
  if (mapped) return mapped;
  const node = /^\/nodes\/([^/]+)$/.exec(target);
  return node && isNodeID(node[1]) ? nodePath(node[1]) : null;
}

export function summaryCardAction(
  card: { actionType: string; actionTarget: string },
  sheetTargets: readonly string[] = [],
): SummaryCardAction | null {
  switch (card.actionType) {
    case "navigate": {
      const path = webPathForCardTarget(card.actionTarget);
      return path ? { kind: "navigate", path } : null;
    }
    case "external":
      return /^https:\/\//.test(card.actionTarget) ? { kind: "external", url: card.actionTarget } : null;
    case "sheet": {
      const path = onboardingCardPath(card);
      if (path) return { kind: "navigate", path };
      return sheetTargets.includes(card.actionTarget) ? { kind: "sheet", target: card.actionTarget } : null;
    }
    default:
      return null;
  }
}

export function clickableCardProps(activate: (() => void) | null) {
  if (!activate) return {};
  return {
    role: "button" as const,
    tabIndex: 0,
    onClick: () => activate(),
    onKeyDown: (event: Pick<KeyboardEvent, "key" | "preventDefault">) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      activate();
    },
  };
}
