import { useNavigate } from "react-router-dom";
import { summaryCardAction } from "../../lib/summaryCardAction";
import type { SummaryCard } from "../../types/api";

export type SheetActions = Partial<Record<string, () => void>>;

export function useCardActivation(sheetActions?: SheetActions) {
  const navigate = useNavigate();
  const sheetTargets = Object.keys(sheetActions ?? {});

  return (card: SummaryCard): (() => void) | null => {
    const action = summaryCardAction(card, sheetTargets);
    if (!action) return null;
    if (action.kind === "navigate") return () => navigate(action.path);
    if (action.kind === "external") return () => window.open(action.url, "_blank", "noopener");
    return () => sheetActions?.[action.target]?.();
  };
}
