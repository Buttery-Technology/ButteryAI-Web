import {
  auditQuestion,
  availableMetrics,
  EMPTY_TRAIL_MESSAGE,
  EMPTY_TRAIL_TITLE,
  formatPercent,
  hasVisualTrail,
  HIDDEN_DETAILS_NOTE,
  METRIC_NAMES,
  metricScore,
  scorePercent,
  scoreTier,
  showsRecordedText,
  stepCountLabel,
  TIER_LABELS,
  type AuditInfo,
} from "../../../../lib/auditMetadata";
import AuditSheet from "./AuditSheet";
import styles from "./AuditBar.module.scss";

interface Props {
  audit: AuditInfo;
  onClose: () => void;
}

const STATUS_LABELS = { passed: "Passed", warning: "Warning", info: "Info" } as const;

const Scores = ({ audit }: { audit: AuditInfo }) => {
  const metrics = availableMetrics(audit);
  if (metrics.length === 0) return null;
  return (
    <div className={styles.scoreRow}>
      {metrics.map((metric) => {
        const score = metricScore(audit, metric);
        const tier = scoreTier(scorePercent(score));
        return (
          <div key={metric} className={styles.scoreCard}>
            <span>{METRIC_NAMES[metric]}</span>
            <strong className={styles[tier]}>{formatPercent(score)}</strong>
            <span className={styles[tier]}>{TIER_LABELS[tier]}</span>
          </div>
        );
      })}
    </div>
  );
};

const TrailSheet = ({ audit, onClose }: Props) => {
  if (!hasVisualTrail(audit)) {
    return (
      <AuditSheet title="Visual Audit Trail" onClose={onClose}>
        <section className={styles.section}>
          <h4>{EMPTY_TRAIL_TITLE}</h4>
          <Scores audit={audit} />
          <p className={styles.note}>{EMPTY_TRAIL_MESSAGE}</p>
        </section>
      </AuditSheet>
    );
  }

  const question = auditQuestion(audit);
  const keywords = audit.trail?.keywords ?? [];
  const steps = audit.trail?.steps ?? [];
  const summary = audit.trail?.outputSummary;
  const showText = showsRecordedText(audit.streamHistory);

  return (
    <AuditSheet title="Visual Audit Trail" onClose={onClose}>
      {question && (
        <section className={styles.section}>
          <h4>Question</h4>
          <p className={styles.question}>{question}</p>
          {keywords.length > 0 && (
            <ul className={styles.keywords}>
              {keywords.map((keyword, index) => (
                <li key={`${keyword}-${index}`}>{keyword}</li>
              ))}
            </ul>
          )}
        </section>
      )}
      {availableMetrics(audit).length > 0 && (
        <section className={styles.section}>
          <h4>Scores</h4>
          <Scores audit={audit} />
        </section>
      )}
      {steps.length > 0 && (
        <section className={styles.section}>
          <h4>Steps</h4>
          {showText ? (
            <ol className={styles.steps}>
              {steps.map((step) => (
                <li key={step.id} className={styles.step}>
                  <div className={styles.stepHead}>
                    <div>
                      <p className={styles.stepTitle}>{step.title}</p>
                      {step.subtitle && <p className={styles.stepSubtitle}>{step.subtitle}</p>}
                    </div>
                    <span className={styles[`status_${step.status}`]}>{STATUS_LABELS[step.status]}</span>
                  </div>
                  {step.fields.length > 0 && (
                    <dl className={styles.fields}>
                      {step.fields.map((field, index) => (
                        <div key={`${field.label}-${index}`}>
                          <dt>{field.label}</dt>
                          <dd>{field.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <p className={styles.note}>
              {stepCountLabel(steps.length)}. {HIDDEN_DETAILS_NOTE}
            </p>
          )}
        </section>
      )}
      {showText && summary && (
        <section className={styles.section}>
          <h4>Output</h4>
          <p className={styles.question}>{summary}</p>
        </section>
      )}
    </AuditSheet>
  );
};

export default TrailSheet;
