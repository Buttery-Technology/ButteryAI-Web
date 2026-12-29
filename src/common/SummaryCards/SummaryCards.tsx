import { clickableCardProps } from "../../lib/summaryCardAction";
import type { SummaryCard } from "../../types/api";
import { useCardActivation, type SheetActions } from "./useCardActivation";
import styles from "./SummaryCards.module.scss";

interface Props {
  cards: SummaryCard[];
  isLoading?: boolean;
  sheetActions?: SheetActions;
}

const SummaryCards = ({ cards, isLoading, sheetActions }: Props) => {
  const activationFor = useCardActivation(sheetActions);

  if (cards.length === 0) return null;

  return (
    <ul className={styles.cards}>
      {cards.map((card, i) => {
        const activate = activationFor(card);
        return (
          <li
            key={card.header + i}
            className={`${card.status ? styles[card.status] : ""} ${activate ? styles.clickable : styles.noAction}`}
            {...clickableCardProps(activate)}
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
