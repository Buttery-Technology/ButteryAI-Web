import { useId, useState } from "react";
import { useKnowledgeReviews } from "../../../hooks/useKnowledgeReviews";
import {
  REVIEW_ALREADY_DECIDED,
  REVIEW_SAVE_ERROR,
  canReplace,
  requestedByText,
  reviewDecisionBody,
  reviewEditorSeed,
} from "../../../lib/governanceView";
import type { KnowledgeReview, KnowledgeReviewDecision } from "../../../types/knowledge";
import styles from "../Team/Team.module.scss";
import local from "./Governance.module.scss";

interface Editor {
  reviewID: string;
  decision: "approveEdited" | "replace";
  text: string;
}

interface Pending {
  reviewID: string;
  decision: KnowledgeReviewDecision;
}

const GENERIC_KINDS = new Set(["network", "server", "unknown", "bad-response"]);

const ReviewsTab = () => {
  const reviews = useKnowledgeReviews();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState<{ reviewID: string; text: string } | null>(null);
  const uid = useId();

  const decide = async (review: KnowledgeReview, decision: KnowledgeReviewDecision, text?: string) => {
    if (pending) return;
    setError(null);
    setPending({ reviewID: review.id, decision });
    const result = await reviews.decide(review.id, reviewDecisionBody(decision, text));
    setPending(null);
    if (result.ok) {
      setEditor(null);
      return;
    }
    if (result.status === 409 && result.message === REVIEW_ALREADY_DECIDED) {
      setEditor(null);
      return;
    }
    setError({ reviewID: review.id, text: GENERIC_KINDS.has(result.kind) ? REVIEW_SAVE_ERROR : result.message });
  };

  const openEditor = (review: KnowledgeReview, decision: "approveEdited" | "replace") => {
    setError(null);
    setEditor({ reviewID: review.id, decision, text: reviewEditorSeed(review, decision) });
  };

  const label = (decision: KnowledgeReviewDecision, idle: string, busy: string) =>
    pending?.decision === decision ? busy : idle;

  return (
    <section aria-labelledby="reviews-heading">
      <div className={styles.sectionHead}>
        <div>
          <h3 id="reviews-heading">Knowledge reviews</h3>
          <p className={styles.intro}>Corrections and disputes waiting for your approval.</p>
        </div>
      </div>

      {reviews.status === "loading" ? (
        <p className={styles.emptyState}>Loading knowledge reviews…</p>
      ) : reviews.status === "unavailable" ? (
        <>
          <p className={styles.emptyState}>Knowledge reviews are unavailable right now.</p>
          <div className={styles.formActions}>
            <button type="button" className={styles.ghostButton} onClick={() => void reviews.refresh()}>Try Again</button>
          </div>
        </>
      ) : reviews.items.length === 0 ? (
        <p className={styles.emptyState}>No knowledge reviews waiting.</p>
      ) : (
        <div>
          {reviews.items.map((review) => {
            const isDispute = review.kind === "dispute";
            const busy = pending?.reviewID === review.id;
            const editing = editor?.reviewID === review.id ? editor : null;
            const requestedBy = requestedByText(review.requesterNames, review.requesterCount);
            return (
              <article key={review.id} className={local.reviewCard} aria-label={`Review: ${review.claim.slice(0, 60)}`}>
                {requestedBy && <p className={styles.rowMeta}>{requestedBy}</p>}
                {isDispute && review.companyKnowledge ? (
                  <div className={local.columns}>
                    <div>
                      <p className={local.label}>Members say</p>
                      <p className={local.claim}>{review.claim}</p>
                    </div>
                    <div>
                      <p className={local.label}>{review.companyKnowledge.name}</p>
                      <p className={local.body}>{review.companyKnowledge.contentExcerpt}</p>
                    </div>
                  </div>
                ) : (
                  <p className={local.claim}>{review.claim}</p>
                )}
                {review.correctionTexts.length > 0 && (
                  <div>
                    <p className={local.label}>Corrections</p>
                    <ul className={local.list}>
                      {review.correctionTexts.map((text, index) => (
                        <li key={index}>{text}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {review.answerExcerpt && (
                  <div>
                    <p className={local.label}>From the answer</p>
                    <p className={local.body}>{review.answerExcerpt}</p>
                  </div>
                )}

                {editing ? (
                  <div className={local.editor}>
                    <label htmlFor={`${uid}-${review.id}`}>{editing.decision === "approveEdited" ? "Text to approve" : "Replacement text"}</label>
                    <textarea
                      id={`${uid}-${review.id}`}
                      value={editing.text}
                      disabled={busy}
                      onChange={(e) => setEditor({ ...editing, text: e.target.value })}
                    />
                    <div className={local.actions}>
                      <button type="button" className={styles.ghostButton} disabled={busy} onClick={() => setEditor(null)}>Cancel</button>
                      <button
                        type="button"
                        className={styles.smallButton}
                        disabled={busy || !editing.text.trim()}
                        onClick={() => void decide(review, editing.decision, editing.text)}
                      >
                        {busy ? "Submitting…" : "Submit"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className={local.actions}>
                    {isDispute ? (
                      <>
                        <button type="button" className={styles.smallButton} disabled={pending !== null} onClick={() => void decide(review, "keep")}>
                          {label("keep", "Keep company knowledge", "Saving…")}
                        </button>
                        {canReplace(review) && (
                          <button type="button" className={styles.ghostButton} disabled={pending !== null} onClick={() => openEditor(review, "replace")}>
                            Replace with correction…
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <button type="button" className={styles.smallButton} disabled={pending !== null} onClick={() => void decide(review, "approve")}>
                          {label("approve", "Approve", "Saving…")}
                        </button>
                        <button type="button" className={styles.ghostButton} disabled={pending !== null} onClick={() => openEditor(review, "approveEdited")}>
                          Edit and approve…
                        </button>
                        <button type="button" className={styles.dangerButton} disabled={pending !== null} onClick={() => void decide(review, "reject")}>
                          {label("reject", "Reject", "Saving…")}
                        </button>
                      </>
                    )}
                  </div>
                )}
                {error?.reviewID === review.id && <p className={styles.errorInline} role="alert">{error.text}</p>}
              </article>
            );
          })}
          {reviews.nextCursor && (
            <div className={styles.formActions}>
              {reviews.moreError && <p className={styles.errorInline} role="alert">{reviews.moreError}</p>}
              <button type="button" className={styles.ghostButton} disabled={reviews.isLoadingMore || pending !== null} onClick={() => void reviews.loadMore()}>
                {reviews.isLoadingMore ? "Loading…" : "Load more"}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

export default ReviewsTab;
