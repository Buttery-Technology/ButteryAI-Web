import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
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
  anchor: HTMLElement | null;
  audit: AuditInfo;
  canViewTrail: boolean;
  onViewTrail: () => void;
  onClose: () => void;
}

const RING_RADIUS = 26;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
const GAP = 6;
const EDGE = 12;

const ScorePopover = ({ anchor, audit, canViewTrail, onViewTrail, onClose }: Props) => {
  const metrics = availableMetrics(audit);
  const [metric, setMetric] = useState<AuditMetric>(metrics[0] ?? "value");
  const rootRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<CSSProperties>({ visibility: "hidden" });
  const percent = scorePercent(metricScore(audit, metric));
  const tier = scoreTier(percent);
  const filled = Math.min(100, Math.max(0, percent)) / 100;

  useLayoutEffect(() => {
    const position = () => {
      const root = rootRef.current;
      if (!root || !anchor) return;
      const rect = anchor.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom - GAP - EDGE;
      const above = rect.top - GAP - EDGE;
      const height = root.scrollHeight;
      const up = height > below && above > below;
      const room = Math.max(0, up ? above : below);
      const left = Math.max(EDGE, Math.min(rect.left, window.innerWidth - root.offsetWidth - EDGE));
      setPlace(
        up
          ? { left, bottom: window.innerHeight - rect.top + GAP, maxHeight: room }
          : { left, top: rect.bottom + GAP, maxHeight: room },
      );
    };
    position();
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [anchor, metric]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !anchor?.contains(target)) onClose();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [anchor, onClose]);

  return createPortal(
    <div ref={rootRef} className={styles.popover} style={place} role="dialog" aria-label="Response scores">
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
    </div>,
    document.body,
  );
};

export default ScorePopover;
