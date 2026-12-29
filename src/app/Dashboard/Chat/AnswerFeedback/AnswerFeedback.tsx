import { FormEvent, useEffect, useRef, useState } from "react";
import { SEND_ANSWER_FEEDBACK } from "../../../../api";
import { feedbackWasRecorded, responseKind } from "../../../../lib/answerFeedback";
import { FEEDBACK_REASONS, feedbackBody, feedbackFailureKind, feedbackOutcomeMessage } from "../../../../lib/feedback";
import { requestOrg } from "../../../../lib/orgRequest";
import type { FeedbackReason } from "../../../../types/governance";
import styles from "./AnswerFeedback.module.scss";

interface Props {
  conversationID: string;
  queryID: string;
}

type Vote = "up" | "down";

const ThumbIcon = ({ down }: { down?: boolean }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={down ? { transform: "rotate(180deg)" } : undefined}>
    <path
      d="M7 22V11M2 13v7a2 2 0 0 0 2 2h12.4a2 2 0 0 0 2-1.7l1.4-9A2 2 0 0 0 17.8 9H14V5a3 3 0 0 0-3-3l-4 9"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const AnswerFeedback = ({ conversationID, queryID }: Props) => {
  const [vote, setVote] = useState<Vote | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [reason, setReason] = useState<FeedbackReason | "">("");
  const [comment, setComment] = useState("");
  const [correction, setCorrection] = useState("");
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (formOpen) formRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [formOpen]);

  const send = async (positive: boolean) => {
    setSending(true);
    setNote(null);
    const body = feedbackBody({
      queryID,
      conversationID,
      positive,
      reason: reason || undefined,
      comment,
      correction,
    });
    const result = await requestOrg<unknown>(SEND_ANSWER_FEEDBACK(body));
    setSending(false);
    const kind = result.ok ? responseKind(result.data) : feedbackFailureKind(result.status);
    const recorded = result.ok && feedbackWasRecorded(kind);
    setNote({ tone: recorded ? "ok" : "error", text: feedbackOutcomeMessage(kind) });
    if (recorded) {
      setVote(positive ? "up" : "down");
      setFormOpen(false);
    }
  };

  const submitNegative = (event: FormEvent) => {
    event.preventDefault();
    if (!sending) void send(false);
  };

  return (
    <div className={styles.root}>
      <div className={styles.thumbs}>
        <button
          type="button"
          className={`${styles.thumb} ${vote === "up" ? styles.chosen : ""}`}
          aria-label="Good answer"
          aria-pressed={vote === "up"}
          disabled={sending || vote !== null}
          onClick={() => {
            setFormOpen(false);
            void send(true);
          }}
        >
          <ThumbIcon />
        </button>
        <button
          type="button"
          className={`${styles.thumb} ${vote === "down" ? styles.chosen : ""}`}
          aria-label="Bad answer"
          aria-pressed={vote === "down"}
          aria-expanded={formOpen}
          disabled={sending || vote !== null}
          onClick={() => {
            setNote(null);
            setFormOpen((open) => !open);
          }}
        >
          <ThumbIcon down />
        </button>
        {note && (
          <span className={note.tone === "ok" ? styles.noteOk : styles.noteError} role={note.tone === "ok" ? "status" : "alert"}>
            {note.text}
          </span>
        )}
      </div>
      {formOpen && (
        <form ref={formRef} className={styles.form} onSubmit={submitNegative}>
          <label className={styles.field}>
            <span>Reason</span>
            <select value={reason} onChange={(e) => setReason(e.target.value as FeedbackReason | "")} disabled={sending}>
              <option value="">Choose a reason</option>
              {FEEDBACK_REASONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            <span>Comment (optional)</span>
            <textarea rows={2} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} disabled={sending} />
          </label>
          <label className={styles.field}>
            <span>What's the right answer?</span>
            <textarea rows={3} maxLength={4000} value={correction} onChange={(e) => setCorrection(e.target.value)} disabled={sending} />
          </label>
          <div className={styles.actions}>
            <button type="button" className={styles.cancel} onClick={() => setFormOpen(false)} disabled={sending}>
              Cancel
            </button>
            <button type="submit" className={styles.send} disabled={sending}>
              {sending ? "Sending…" : "Send"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default AnswerFeedback;
