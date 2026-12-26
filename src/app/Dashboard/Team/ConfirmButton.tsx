import { useRef, useState } from "react";
import { useClickAway } from "./useClickAway";
import styles from "./Team.module.scss";

interface Props {
  label: string;
  confirmLabel?: string;
  onConfirm: () => void | Promise<void>;
  disabled?: boolean;
  ariaLabel?: string;
}

const ConfirmButton = ({ label, confirmLabel = "Confirm", onConfirm, disabled, ariaLabel }: Props) => {
  const [armed, setArmed] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useClickAway(ref, armed, () => setArmed(false));

  return (
    <span ref={ref} className={styles.confirmGroup}>
      {armed ? (
        <>
          <button type="button" className={styles.dangerButton} onClick={() => { setArmed(false); void onConfirm(); }}>
            {confirmLabel}
          </button>
          <button type="button" className={styles.ghostButton} onClick={() => setArmed(false)}>
            Cancel
          </button>
        </>
      ) : (
        <button type="button" className={styles.dangerButton} disabled={disabled} aria-label={ariaLabel} onClick={() => setArmed(true)}>
          {label}
        </button>
      )}
    </span>
  );
};

export default ConfirmButton;
