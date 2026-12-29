import { useId, useState, type FormEvent } from "react";
import { KNOWLEDGE_ACCESS_OPTIONS, noteDraftError, type NoteDraft } from "../../../lib/knowledge";
import type { KnowledgeAccess } from "../../../types/knowledge";
import styles from "../Team/Team.module.scss";
import local from "./Knowledge.module.scss";

interface Props {
  heading: string;
  subtitle?: string;
  initial: NoteDraft;
  submitLabel: string;
  busyLabel: string;
  onSubmit: (draft: NoteDraft) => Promise<string | null>;
  onCancel: () => void;
}

const NoteForm = ({ heading, subtitle, initial, submitLabel, busyLabel, onSubmit, onCancel }: Props) => {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const uid = useId();

  const set = <K extends keyof NoteDraft>(key: K, value: NoteDraft[K]) => setDraft((prev) => ({ ...prev, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;
    const problem = noteDraftError(draft);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setIsSubmitting(true);
    const failure = await onSubmit(draft);
    setIsSubmitting(false);
    if (failure) setError(failure);
  };

  return (
    <form className={styles.panel} onSubmit={submit} aria-label={heading}>
      <h4>{heading}</h4>
      {subtitle && <p className={styles.hint}>{subtitle}</p>}
      <div className={styles.formField}>
        <label htmlFor={`${uid}-name`}>Name<span aria-hidden="true">*</span></label>
        <input id={`${uid}-name`} value={draft.name} required onChange={(e) => set("name", e.target.value)} />
      </div>
      <div className={styles.formField}>
        <label htmlFor={`${uid}-body`}>Description<span aria-hidden="true">*</span></label>
        <textarea id={`${uid}-body`} className={local.textarea} value={draft.body} required onChange={(e) => set("body", e.target.value)} />
      </div>
      <div className={styles.formRow}>
        <div className={styles.formField}>
          <label htmlFor={`${uid}-access`}>Access</label>
          <select id={`${uid}-access`} value={draft.access} onChange={(e) => set("access", e.target.value as KnowledgeAccess)}>
            {KNOWLEDGE_ACCESS_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>{option.label}</option>
            ))}
          </select>
        </div>
        <div className={styles.formField}>
          <label htmlFor={`${uid}-domain`}>Domain</label>
          <input id={`${uid}-domain`} value={draft.domain} placeholder="e.g., engineering" onChange={(e) => set("domain", e.target.value)} />
        </div>
      </div>
      <div className={styles.formRow}>
        <div className={styles.formField}>
          <label htmlFor={`${uid}-categories`}>Categories</label>
          <input id={`${uid}-categories`} value={draft.categories} placeholder="Separate with commas" onChange={(e) => set("categories", e.target.value)} />
        </div>
        <div className={styles.formField}>
          <label htmlFor={`${uid}-tags`}>Tags</label>
          <input id={`${uid}-tags`} value={draft.tags} placeholder="Separate with commas" onChange={(e) => set("tags", e.target.value)} />
        </div>
      </div>
      {error && <p className={styles.errorInline} role="alert">{error}</p>}
      <div className={styles.formActions}>
        <button type="submit" className={styles.primaryButton} disabled={isSubmitting}>
          {isSubmitting ? busyLabel : submitLabel}
        </button>
        <button type="button" className={styles.ghostButton} disabled={isSubmitting} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
};

export default NoteForm;
