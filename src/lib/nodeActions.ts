import type { NodeAction } from "../types/api";

const UNAVAILABLE = new Set(["powerCycle", "diagnostics", "share"]);

export const visibleNodeActions = (actions: NodeAction[]): NodeAction[] =>
  actions
    .filter((action) => !UNAVAILABLE.has(action.id) && action.actionType !== "sheet")
    .sort((a, b) => a.order - b.order);
