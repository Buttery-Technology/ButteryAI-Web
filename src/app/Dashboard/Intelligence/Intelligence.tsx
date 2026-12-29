import { Link } from "react-router-dom";
import { useKnowledgeTotal } from "../../../hooks/useKnowledgeTotal";
import { useSkills } from "../../../hooks/useSkills";
import {
  activityCards,
  knowledgeStat,
  skillStats,
  trustValueCards,
  type StatCard,
} from "../../../lib/intelligence";
import type { SummaryCard } from "../../../types/api";
import styles from "./Intelligence.module.scss";

interface Props {
  summaryCards: SummaryCard[];
  isLoading: boolean;
}

const Cards = ({ cards }: { cards: StatCard[] }) => (
  <ul className={styles.cards}>
    {cards.map((card, index) => (
      <li key={`${card.header}-${index}`} className={card.status ? styles[card.status] : undefined}>
        <h4>{card.header}</h4>
        <p className={styles.cardTitle}>{card.title}</p>
        <p className={styles.cardDescription}>{card.description}</p>
      </li>
    ))}
  </ul>
);

const Intelligence = ({ summaryCards, isLoading }: Props) => {
  const skills = useSkills();
  const knowledge = useKnowledgeTotal();
  const knowledgeCard = knowledgeStat(knowledge.total);
  const trustValue = trustValueCards(summaryCards);
  const activity = activityCards(summaryCards);

  return (
    <div className={styles.root}>
      <div className={styles.header}>
        <h2>Intelligence</h2>
      </div>

      <section className={styles.panel} aria-labelledby="intelligence-knowledge">
        <h3 id="intelligence-knowledge">Knowledge</h3>
        <p className={styles.info}>Documents your Workspace can draw on.</p>
        {knowledge.isLoading ? (
          <p className={styles.emptyState}>Loading</p>
        ) : knowledge.error ? (
          <p className={styles.error}>{knowledge.error}</p>
        ) : knowledgeCard ? (
          <Cards cards={[knowledgeCard]} />
        ) : (
          <p className={styles.emptyState}>No knowledge items yet. Add knowledge to improve your Workspace’s responses.</p>
        )}
      </section>

      <section className={styles.panel} aria-labelledby="intelligence-skills">
        <div className={styles.sectionHead}>
          <h3 id="intelligence-skills">Skills</h3>
          <Link to="/dashboard/skills" className={styles.manage}>Manage Skills</Link>
        </div>
        <p className={styles.info}>Reusable procedures you create, ButteryAI learns, or teammates share with you.</p>
        {skills.isLoading ? (
          <p className={styles.emptyState}>Loading</p>
        ) : skills.error ? (
          <p className={styles.error}>{skills.error}</p>
        ) : skills.skills.length === 0 ? (
          <p className={styles.emptyState}>No skills yet. ButteryAI can learn reusable procedures as you work.</p>
        ) : (
          <Cards cards={skillStats(skills.skills)} />
        )}
      </section>

      <section className={styles.panel} aria-labelledby="intelligence-trust">
        <h3 id="intelligence-trust">Trust &amp; Value</h3>
        <p className={styles.info}>Average trust and value scores across recent responses.</p>
        {isLoading ? (
          <p className={styles.emptyState}>Loading</p>
        ) : trustValue.length > 0 ? (
          <Cards cards={trustValue} />
        ) : (
          <p className={styles.emptyState}>Trust and value scores will appear once your nodes have been evaluated.</p>
        )}
      </section>

      <section className={styles.panel} aria-labelledby="intelligence-activity">
        <h3 id="intelligence-activity">Activity</h3>
        <p className={styles.info}>Query volume and Workspace engagement over time.</p>
        {isLoading ? (
          <p className={styles.emptyState}>Loading</p>
        ) : activity.length > 0 ? (
          <Cards cards={activity} />
        ) : (
          <p className={styles.emptyState}>Activity data will appear once queries have been processed.</p>
        )}
      </section>
    </div>
  );
};

export default Intelligence;
