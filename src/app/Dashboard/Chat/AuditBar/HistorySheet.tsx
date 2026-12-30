import {
  apiCallLabel,
  formatTokenCount,
  HIDDEN_DETAILS_NOTE,
  historySummary,
  roleBadge,
  showsRecordedText,
  sourceTitle,
  stageBadge,
  swiftDate,
  type HistoryEntry,
} from "../../../../lib/auditMetadata";
import AuditSheet from "./AuditSheet";
import styles from "./AuditBar.module.scss";

interface Props {
  history: HistoryEntry[];
  onClose: () => void;
}

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", second: "2-digit" });

const HistorySheet = ({ history, onClose }: Props) => {
  const summary = historySummary(history);
  const showText = showsRecordedText(history);

  return (
    <AuditSheet title="Stream History" onClose={onClose}>
      {(summary.total > 0 || summary.elapsed) && (
        <div className={styles.totals}>
          {summary.total > 0 && (
            <>
              <span className={styles.stat}>
                <span>Input</span>
                <strong className={styles.good}>{formatTokenCount(summary.input)}</strong>
              </span>
              <span className={styles.stat}>
                <span>Output</span>
                <strong className={styles.excellent}>{formatTokenCount(summary.output)}</strong>
              </span>
              <span className={styles.stat}>
                <span>Total</span>
                <strong>{formatTokenCount(summary.total)}</strong>
              </span>
            </>
          )}
          {summary.elapsed && (
            <span className={styles.stat}>
              <span>Time</span>
              <strong>{summary.elapsed}</strong>
            </span>
          )}
          {summary.apiCalls > 0 && <span className={styles.callCount}>{apiCallLabel(summary.apiCalls)}</span>}
        </div>
      )}
      {!showText && <p className={styles.note}>{HIDDEN_DETAILS_NOTE}</p>}
      <ol className={styles.history}>
        {history.map((entry) => {
          const stage = stageBadge(entry);
          const role = roleBadge(entry);
          const date = swiftDate(entry.timestamp);
          const hasTokens = entry.inputTokens > 0 || entry.outputTokens > 0;
          return (
            <li key={entry.id} className={entry.type === "error" ? styles.historyError : styles.historyRow}>
              <div className={styles.historyMeta}>
                {date && <time dateTime={date.toISOString()}>{timeFormat.format(date)}</time>}
                {stage && <span className={styles.badge}>{stage}</span>}
                {role && <span className={styles.roleBadge}>{role}</span>}
                {hasTokens && (
                  <span className={styles.tokens}>
                    {formatTokenCount(entry.inputTokens)} in · {formatTokenCount(entry.outputTokens)} out
                  </span>
                )}
              </div>
              {showText && (
                <>
                  {sourceTitle(entry) && <p className={styles.historySource}>{sourceTitle(entry)}</p>}
                  {entry.content && <p className={styles.historyContent}>{entry.content}</p>}
                </>
              )}
            </li>
          );
        })}
      </ol>
    </AuditSheet>
  );
};

export default HistorySheet;
