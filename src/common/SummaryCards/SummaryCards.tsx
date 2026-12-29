import { useNavigate } from "react-router-dom";
import { summaryCardAction, type SummaryCardAction } from "../../lib/summaryCardAction";
import type { SummaryCard } from "../../types/api";
import styles from "./SummaryCards.module.scss";

interface Props {
  cards: SummaryCard[];
  isLoading?: boolean;
  sheetActions?: Partial<Record<string, () => void>>;
}

const SummaryCards = ({ cards, isLoading, sheetActions }: Props) => {
  const navigate = useNavigate();
  const sheetTargets = Object.keys(sheetActions ?? {});

  const runAction = (action: SummaryCardAction) => {
    if (action.kind === "navigate") navigate(action.path);
    else if (action.kind === "external") window.open(action.url, "_blank", "noopener");
    else sheetActions?.[action.target]?.();
  };

  if (cards.length === 0) return null;

  return (
    <ul className={styles.cards}>
      {cards.map((card, i) => {
        const action = summaryCardAction(card, sheetTargets);
        return (
          <li
            key={card.header + i}
            className={`${card.status ? styles[card.status] : ""} ${action ? styles.clickable : styles.noAction}`}
            onClick={action ? () => runAction(action) : undefined}
          >
            <h2>{card.header}</h2>
            <h3>
              {isLoading ? "—" : card.title}
              {card.trend === "up" ? " ↑" : card.trend === "down" ? " ↓" : ""}
            </h3>
            <p>{card.description}</p>
          </li>
        );
      })}
    </ul>
  );
};

export { SummaryCards };
export default SummaryCards;
