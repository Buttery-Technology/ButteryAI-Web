import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import styles from "./AuditBar.module.scss";

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

const AuditSheet = ({ title, onClose, children }: Props) => {
  const titleID = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    titleRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className={styles.overlay} onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby={titleID}>
        <div className={styles.sheetHead}>
          <h3 id={titleID} ref={titleRef} tabIndex={-1}>
            {title}
          </h3>
          <button type="button" className={styles.doneButton} onClick={onClose}>
            Done
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
};

export default AuditSheet;
