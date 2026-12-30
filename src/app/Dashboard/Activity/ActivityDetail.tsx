import { useEffect, useRef } from "react";
import { detailSections, type AuditLink } from "../../../lib/activity";
import team from "../Team/Team.module.scss";
import styles from "./Activity.module.scss";

interface Props {
  link: AuditLink;
  onClose: () => void;
}

const ActivityDetail = ({ link, onClose }: Props) => {
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    titleRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className={styles.overlay} onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby="activity-detail-title">
        <div className={styles.sheetHead}>
          <h3 id="activity-detail-title" ref={titleRef} tabIndex={-1}>
            Record {link.sequence}
          </h3>
          <button type="button" className={team.smallButton} onClick={onClose}>
            Done
          </button>
        </div>
        {detailSections(link).map((section) => (
          <section key={section.title} className={styles.detailSection}>
            <h4>{section.title}</h4>
            <dl>
              {section.fields.map((field) => (
                <div key={field.label} className={styles.field}>
                  <dt>{field.label}</dt>
                  <dd>{field.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </div>
  );
};

export default ActivityDetail;
