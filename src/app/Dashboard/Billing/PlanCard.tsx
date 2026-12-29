import type { ReactNode } from "react";
import { planPrice, SALES_MAILTO, type PlanCTA } from "../../../lib/billing";
import type { Plan } from "../../../types/billing";
import team from "../Team/Team.module.scss";
import styles from "./Billing.module.scss";

interface Props {
  plan: Plan;
  isCurrent: boolean;
  cta: PlanCTA | null;
  busyLabel: string | null;
  disabled: boolean;
  onAction: (cta: PlanCTA) => void;
  children?: ReactNode;
}

const PlanCard = ({ plan, isCurrent, cta, busyLabel, disabled, onAction, children }: Props) => {
  const price = planPrice(plan);
  const headingID = `plan-${plan.tier}`;

  return (
    <article className={`${styles.planCard} ${isCurrent ? styles.planCardCurrent : ""}`} aria-labelledby={headingID}>
      <div className={styles.planHead}>
        <h4 id={headingID} className={styles.planName}>
          {plan.displayName}
        </h4>
        {isCurrent && <span className={`${team.badge} ${team.badgeOwner}`}>Current</span>}
      </div>
      {plan.tagline && <p className={styles.planTagline}>{plan.tagline}</p>}
      <p className={styles.planPrice}>
        <span className={styles.planAmount}>{price.amount}</span>
        <span className={styles.planUnit}>{price.unit}</span>
      </p>
      {plan.features.length > 0 && (
        <ul className={styles.features}>
          {plan.features.map((feature) => (
            <li key={feature} className={styles.feature}>
              {feature}
            </li>
          ))}
        </ul>
      )}
      {children}
      {cta && (
        <div className={styles.planActions}>
          {cta.action === "contactSales" ? (
            <a className={`${team.primaryButton} ${styles.ctaLink}`} href={SALES_MAILTO}>
              {cta.label}
            </a>
          ) : (
            <button
              type="button"
              className={team.primaryButton}
              disabled={cta.disabled || disabled || busyLabel !== null}
              onClick={() => onAction(cta)}
            >
              {busyLabel ?? cta.label}
            </button>
          )}
        </div>
      )}
    </article>
  );
};

export default PlanCard;
