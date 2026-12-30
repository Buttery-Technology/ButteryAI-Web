import { useCallback, useState } from "react";
import {
  canShowHistory,
  displayScore,
  formatPercent,
  hasVisualTrail,
  historySummary,
  METRIC_NAMES,
  permissionCountHelp,
  scorePercent,
  scoreTier,
  type AuditInfo,
} from "../../../../lib/auditMetadata";
import HistorySheet from "./HistorySheet";
import ScorePopover from "./ScorePopover";
import TrailSheet from "./TrailSheet";
import styles from "./AuditBar.module.scss";

interface Props {
  audit: AuditInfo;
}

type Open = "scores" | "history" | "trail" | null;

const ShieldIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" />
    <rect x="9" y="11" width="6" height="5" rx="1" />
    <path d="M10.5 11V9.5a1.5 1.5 0 0 1 3 0V11" />
  </svg>
);

const AuditBar = ({ audit }: Props) => {
  const [open, setOpen] = useState<Open>(null);
  const [scoreButton, setScoreButton] = useState<HTMLButtonElement | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const score = displayScore(audit);
  const tier = score ? scoreTier(scorePercent(score.score)) : null;
  const showHistory = canShowHistory(audit);
  const elapsed = historySummary(audit.streamHistory).elapsed;

  if (!elapsed && !score && audit.permissionGrantCount === 0 && !audit.hasTrail) return null;

  return (
    <div className={styles.root}>
      {elapsed && (
        <span className={styles.elapsed} title="Time">
          {elapsed}
        </span>
      )}
      {score && tier && (
        <>
          <button
            ref={setScoreButton}
            type="button"
            className={`${styles.score} ${styles[tier]}`}
            title={METRIC_NAMES[score.metric]}
            aria-haspopup="dialog"
            aria-expanded={open === "scores"}
            onClick={() => setOpen(open === "scores" ? null : "scores")}
          >
            {formatPercent(score.score)}
          </button>
          {open === "scores" && <ScorePopover anchor={scoreButton} audit={audit} canViewTrail={hasVisualTrail(audit)} onViewTrail={() => setOpen("trail")} onClose={close} />}
        </>
      )}
      {audit.permissionGrantCount > 0 && (
        <span className={styles.permissions} title={permissionCountHelp(audit.permissionGrantCount)}>
          <ShieldIcon />
          <span aria-hidden="true">{audit.permissionGrantCount}</span>
          <span className={styles.visuallyHidden}>{permissionCountHelp(audit.permissionGrantCount)}</span>
        </span>
      )}
      {showHistory && (
        <button type="button" className={styles.action} onClick={() => setOpen("history")}>
          Show History
        </button>
      )}
      {audit.hasTrail && (
        <button type="button" className={styles.action} onClick={() => setOpen("trail")}>
          View Audit Trail
        </button>
      )}
      {open === "history" && <HistorySheet history={audit.streamHistory} onClose={close} />}
      {open === "trail" && <TrailSheet audit={audit} onClose={close} />}
    </div>
  );
};

export default AuditBar;
