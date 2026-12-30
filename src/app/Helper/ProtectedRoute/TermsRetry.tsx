import { INFO_EMAIL } from "@common/contact";
import styles from "./TermsRetry.module.scss";

const TermsRetry = ({ onRetry, onSignOut }: { onRetry: () => Promise<void>; onSignOut: () => void }) => (
  <div className={styles.root}>
    <div className={styles.box} role="alert">
      <h1 className={styles.title}>We couldn’t save your agreement to the Terms.</h1>
      <p className={styles.text}>
        Check your connection, then try again. If it keeps happening, email{" "}
        <a href={`mailto:${INFO_EMAIL}`}>{INFO_EMAIL}</a>.
      </p>
      <button type="button" className={styles.button} onClick={() => void onRetry()}>
        Try again
      </button>
      <button type="button" className={styles.signOut} onClick={() => onSignOut()}>
        Sign out
      </button>
    </div>
  </div>
);

export default TermsRetry;
