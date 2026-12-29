import type { CardStatus, SummaryCard } from "../types/api";
import type { SkillResponse } from "../types/skill";

export interface StatCard {
  header: string;
  title: string;
  description: string;
  status?: CardStatus;
}

export const toStat = (card: SummaryCard): StatCard => ({
  header: card.header,
  title: card.title,
  description: card.description,
  ...(card.status ? { status: card.status } : {}),
});

export const parseKnowledgeTotal = (data: unknown): number | null => {
  const total = (data as { total?: unknown } | null | undefined)?.total;
  return typeof total === "number" && Number.isInteger(total) && total >= 0 ? total : null;
};

export const knowledgeStat = (total: number | null): StatCard | null =>
  total === null || total === 0
    ? null
    : { header: "Knowledge", title: total === 1 ? "1 Item" : `${total} Items`, description: "In your library" };

export const skillStats = (skills: readonly SkillResponse[]): StatCard[] => {
  const active = skills.filter((s) => s.enabled && s.approvalState === "approved").length;
  const auto = skills.filter((s) => s.source === "auto").length;
  return [
    { header: "Skills", title: String(skills.length), description: `${active} active` },
    { header: "Auto-authored", title: String(auto), description: "Learned by ButteryAI" },
  ];
};

export const trustValueCards = (cards: readonly SummaryCard[]): StatCard[] => {
  const grade = cards.find((c) => c.type === "grade");
  const rest = cards
    .filter((c) => c.type === "trust" || c.type === "value" || c.type === "security")
    .slice(0, 3);
  return (grade ? [grade, ...rest] : rest).map(toStat);
};

export const activityCards = (cards: readonly SummaryCard[]): StatCard[] =>
  [cards.find((c) => c.type === "health"), cards.find((c) => c.type === "activity")]
    .filter((c): c is SummaryCard => c !== undefined)
    .map(toStat);
