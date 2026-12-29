import { useState } from "react";
import { useApprovals } from "../../../hooks/useApprovals";
import { formatErrorWhen } from "../../../lib/errorLookup";
import {
  APPROVALS_UNAVAILABLE_TEXT,
  APPROVALS_UNAVAILABLE_TITLE,
  approvalResource,
  approvalsSummary,
  requesterLabel,
} from "../../../lib/governanceView";
import type { Notice } from "../Team/types";
import styles from "../Team/Team.module.scss";
import local from "./Governance.module.scss";

interface Props {
  orgID: string | undefined;
  userID: string | undefined;
}

interface Pending {
  id: string;
  decision: "approve" | "deny";
}

const ApprovalsTab = ({ orgID, userID }: Props) => {
  const approvals = useApprovals(orgID);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<Pending | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const decide = async (id: string, decision: "approve" | "deny") => {
    if (pending) return;
    setNotice(null);
    setPending({ id, decision });
    const result = await approvals.decide(id, decision, reasons[id] ?? "");
    setPending(null);
    if (!result.ok) {
      setNotice({ tone: "error", text: result.message });
      if (result.status === 409) void approvals.refresh();
    }
  };

  const subtitle =
    approvals.status === "unavailable"
      ? APPROVALS_UNAVAILABLE_TITLE
      : approvals.status === "ready"
        ? approvals.items.length === 0
          ? "No pending requests"
          : approvalsSummary(approvals.items.length, approvals.total)
        : "";

  return (
    <section aria-labelledby="approvals-heading">
      <div className={styles.sectionHead}>
        <div>
          <h3 id="approvals-heading">Approval Requests</h3>
          {subtitle && <p className={styles.intro}>{subtitle}</p>}
        </div>
        {orgID && approvals.status !== "unavailable" && (
          <button type="button" className={styles.ghostButton} disabled={approvals.status === "loading" || pending !== null} onClick={() => void approvals.refresh()}>
            Refresh
          </button>
        )}
      </div>

      {notice && <p className={styles.error} role="alert">{notice.text}</p>}

      {approvals.status === "loading" ? (
        <p className={styles.emptyState}>Loading approval requests…</p>
      ) : approvals.status === "unavailable" ? (
        <div className={styles.emptyState}>
          <p><strong>{APPROVALS_UNAVAILABLE_TITLE}</strong></p>
          <p>{APPROVALS_UNAVAILABLE_TEXT}</p>
        </div>
      ) : approvals.status === "error" ? (
        <>
          <p className={styles.error} role="alert">{approvals.error}</p>
          <button type="button" className={styles.ghostButton} onClick={() => void approvals.refresh()}>Try Again</button>
        </>
      ) : approvals.items.length === 0 ? (
        <div className={styles.emptyState}>
          <p><strong>No pending requests</strong></p>
          <p>Requests that need an owner or admin's approval will appear here.</p>
        </div>
      ) : (
        <ul className={styles.rows}>
          {approvals.items.map((request) => {
            const resource = approvalResource(request);
            const busy = pending?.id === request.id;
            const requested = formatErrorWhen(request.createdAt);
            const expires = formatErrorWhen(request.expiresAt);
            return (
              <li key={request.id} className={styles.row}>
                <div className={styles.rowMain}>
                  <p className={styles.rowTitle}>{resource.title}</p>
                  {resource.target && <p className={`${styles.rowSub} ${local.mono}`}>{resource.target}</p>}
                  <p className={styles.rowSub}>Requested by {requesterLabel(request.requesterId, userID)}</p>
                  {request.requesterJustification && <p className={styles.rowSub}>Justification: {request.requesterJustification}</p>}
                  {request.matchedRuleName && <p className={styles.rowSub}>Rule: {request.matchedRuleName}</p>}
                  {request.reason && <p className={styles.rowSub}>{request.reason}</p>}
                  {(requested || expires) && (
                    <p className={styles.rowSub}>
                      {requested && `Requested ${requested}`}
                      {requested && expires && " · "}
                      {expires && `Expires ${expires}`}
                    </p>
                  )}
                </div>
                <div className={styles.rowActions}>
                  <input
                    className={local.reasonInput}
                    placeholder="Reason (optional)"
                    aria-label={`Reason for ${resource.title} (optional)`}
                    value={reasons[request.id] ?? ""}
                    disabled={pending !== null}
                    onChange={(e) => setReasons((prev) => ({ ...prev, [request.id]: e.target.value }))}
                  />
                  <button type="button" className={styles.smallButton} disabled={pending !== null} onClick={() => void decide(request.id, "approve")}>
                    {busy && pending?.decision === "approve" ? "Approving…" : "Approve"}
                  </button>
                  <button type="button" className={styles.dangerButton} disabled={pending !== null} onClick={() => void decide(request.id, "deny")}>
                    {busy && pending?.decision === "deny" ? "Denying…" : "Deny"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default ApprovalsTab;
