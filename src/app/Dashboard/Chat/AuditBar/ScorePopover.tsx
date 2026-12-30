import { useEffect, useRef, useState } from "react";
import {
  availableMetrics,
  IMPROVEMENT_TIPS,
  interpretation,
  LEARN_MORE_URL,
  METRIC_DESCRIPTIONS,
  METRIC_NAMES,
  metricScore,
  scorePercent,
  scoreTier,
  TIER_LABELS,
  type AuditInfo,
  type AuditMetric,
} from "../../../../lib/auditMetadata";
import styles from "./AuditBar.module.scss";

interface Props {
  audit: AuditInfo;
  canViewTrail: boolean;
  onViewTrail: () => void;
  onClose: () => void;
}

const RING_RADIUS = 26;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

const ScorePopover = ({ audit, canViewTrail, onViewTrail, onClose }: Props) => {
  const metrics = availableMetrics(audit);
  const [metric, setMetric] = useState<AuditMetric>(metrics[0] ?? "value");
  const rootRef = useRef<HTMLDivElement>(null);
  const percent = scorePercent(metricScore(audit, metric));
  const tier = scoreTier(percent);
  const filled = Math.min(100, Math.max(0, percent)) / 100;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const onPointer = (event: PointerEvent) => {
      const root = rootRef.current;
      if (root && !root.parentElement?.contains(event.target as Node)) onClose();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [onClose]);

  return (
    <div ref={rootRef} className={styles.popover} role="dialog" aria-label="Response scores">
      {metrics.length > 1 && (
        <div className={styles.tabs} role="tablist">
          {metrics.map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={item === metric}
              className={item === metric ? styles.tabSelected : styles.tab}
              onClick={() => setMetric(item)}
            >
              {METRIC_NAMES[item]}
            </button>
          ))}
        </div>
      )}
      <div className={styles.ringRow}>
        <svg className={styles[tier]} width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r={RING_RADIUS} className={styles.ringTrack} />
          <circle
            cx="32"
            cy="32"
            r={RING_RADIUS}
            className={styles.ringFill}
            strokeDasharray={RING_LENGTH}
            strokeDashoffset={RING_LENGTH * (1 - filled)}
            transform="rotate(-90 32 32)"
          />
          <text x="32" y="37" textAnchor="middle" className={styles.ringText}>
            {percent}
          </text>
        </svg>
        <div>
          <p className={styles.popoverTitle}>{METRIC_NAMES[metric]}</p>
          <p className={`${styles.tierLabel} ${styles[tier]}`}>{TIER_LABELS[tier]}</p>
        </div>
      </div>
      <p className={styles.popoverText}>{METRIC_DESCRIPTIONS[metric]}</p>
      <h4 className={styles.popoverHeading}>How to interpret</h4>
      <p className={styles.popoverText}>{interpretation(metric, tier)}</p>
      {percent < 75 && (
        <>
          <h4 className={styles.popoverHeading}>How to improve</h4>
          <ul className={styles.tips}>
            {IMPROVEMENT_TIPS[metric].map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </>
      )}
      <div className={styles.popoverFooter}>
        {canViewTrail && (
          <button type="button" className={styles.linkButton} onClick={onViewTrail}>
            View Visual Audit Trail
          </button>
        )}
        <a className={styles.linkButton} href={LEARN_MORE_URL} target="_blank" rel="noopener noreferrer">
          Learn more
        </a>
      </div>
    </div>
  );
};

export default ScorePopover;
