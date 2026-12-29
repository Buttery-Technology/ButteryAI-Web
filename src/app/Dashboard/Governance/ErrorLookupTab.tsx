import { useState, type FormEvent } from "react";
import { useErrorLookup } from "../../../hooks/useErrorLookup";
import {
  ERROR_REFERENCE_INVALID,
  errorKindLabel,
  normalizeErrorReference,
} from "../../../lib/errorReference";
import {
  LOOKUP_NOTE,
  LOOKUP_NOTE_TRUNCATED,
  errorSourceLabel,
  formatErrorDay,
  formatErrorWhen,
  runByLabel,
} from "../../../lib/errorLookup";
import type { ErrorDetail } from "../../../types/governance";
import styles from "../Team/Team.module.scss";
import local from "./Governance.module.scss";

const DetailView = ({ detail }: { detail: ErrorDetail }) => {
  const source = errorSourceLabel(detail.source);
  const when = formatErrorWhen(detail.occurredAt);
  const kept = formatErrorDay(detail.expiresAt);
  return (
    <div>
      <dl className={local.grid}>
        <dt>What failed</dt>
        <dd>{errorKindLabel(detail.kind)}</dd>
        <dt>Code</dt>
        <dd className={local.mono}>{detail.code}</dd>
        {when && (
          <>
            <dt>When</dt>
            <dd>{when}</dd>
          </>
        )}
        {source && (
          <>
            <dt>Source</dt>
            <dd>{source}</dd>
          </>
        )}
        <dt>Run by</dt>
        <dd>{runByLabel(detail.requester)}</dd>
        {detail.conversationId && (
          <>
            <dt>Conversation</dt>
            <dd className={local.mono}>{detail.conversationId}</dd>
          </>
        )}
        <dt>Query</dt>
        <dd className={local.mono}>{detail.queryId}</dd>
        {kept && (
          <>
            <dt>Kept until</dt>
            <dd>{kept}</dd>
          </>
        )}
      </dl>
      <h4 className={styles.subhead}>Error</h4>
      <pre className={local.maskedText}>{detail.maskedText}</pre>
      <p className={local.footnote}>
        {LOOKUP_NOTE}
        {detail.maskedTextTruncated && LOOKUP_NOTE_TRUNCATED}
      </p>
    </div>
  );
};

const ErrorLookupTab = () => {
  const { state, lookup } = useErrorLookup();
  const [input, setInput] = useState("");
  const [invalid, setInvalid] = useState(false);
  const isLoading = state.phase === "loading";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isLoading || !input.trim()) return;
    const reference = normalizeErrorReference(input);
    if (!reference) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setInput(reference);
    void lookup(reference);
  };

  return (
    <section aria-labelledby="lookup-heading">
      <div className={styles.sectionHead}>
        <div>
          <h3 id="lookup-heading">Error lookup</h3>
          <p className={styles.intro}>What went wrong behind an error reference. Read-only.</p>
        </div>
      </div>

      <form className={local.lookupForm} onSubmit={submit}>
        <input
          className={local.lookupInput}
          placeholder="E-XXXX-XXXX"
          aria-label="Error reference"
          autoCapitalize="characters"
          spellCheck={false}
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setInvalid(false);
          }}
        />
        <button type="submit" className={styles.primaryButton} disabled={isLoading || !input.trim()}>
          Look Up
        </button>
      </form>

      {invalid && <p className={styles.errorInline} role="alert">{ERROR_REFERENCE_INVALID}</p>}

      <div aria-live="polite">
        {state.phase === "idle" && !invalid && (
          <div className={local.result}>
            <strong>Enter a reference</strong>
            <span>Members see it under an answer that failed.</span>
          </div>
        )}
        {state.phase === "loading" && <p className={styles.emptyState}>Looking up {state.reference}…</p>}
        {state.phase === "done" && state.outcome.kind === "found" && <DetailView detail={state.outcome.detail} />}
        {state.phase === "done" && state.outcome.kind === "forbidden" && (
          <div className={local.result}>
            <strong>Only owners and admins can see these details</strong>
            <span>Ask an owner or admin of the organization that ran this answer.</span>
          </div>
        )}
        {state.phase === "done" && state.outcome.kind === "notFound" && (
          <div className={local.result}>
            <strong>No details for this reference</strong>
            <span>Check the reference. Details are deleted with their conversation and expire after 30 days.</span>
          </div>
        )}
        {state.phase === "done" && state.outcome.kind === "unavailable" && (
          <div className={local.result}>
            <strong>Details aren't available yet</strong>
            <span>Try again later.</span>
            <div>
              <button type="button" className={styles.ghostButton} onClick={() => void lookup(state.reference)}>Try Again</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default ErrorLookupTab;
