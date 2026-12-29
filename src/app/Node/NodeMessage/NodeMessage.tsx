import { Link } from "react-router-dom";
import styles from "./NodeMessage.module.scss";

interface Props {
  title: string;
  body: string;
  canRetry?: boolean;
  onRetry?: () => void;
  inline?: boolean;
}

const NodeMessage = ({ title, body, canRetry, onRetry, inline }: Props) => (
  <div className={inline ? styles.inline : styles.root}>
    <div className={styles.panel} role="alert">
      <h2 className={styles.title}>{title}</h2>
      <p className={styles.body}>{body}</p>
      <div className={styles.actions}>
        {canRetry && onRetry && (
          <button type="button" className={styles.retryButton} onClick={onRetry}>
            Retry
          </button>
        )}
        {!inline && (
          <Link to="/dashboard" className={styles.backLink}>
            Back to dashboard
          </Link>
        )}
      </div>
    </div>
  </div>
);

export { NodeMessage };
export default NodeMessage;
