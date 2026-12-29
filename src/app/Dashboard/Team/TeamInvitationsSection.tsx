import { useState } from "react";
import { roleLabel } from "../../../lib/teamAccess";
import {
  declinedMessage,
  inboxMessage,
  inviteSectionView,
  joinConfirmMessage,
  joinedMessage,
  roleSummary,
} from "../../../lib/teamInvites";
import ConfirmButton from "./ConfirmButton";
import { formatDate } from "./format";
import { useTeamInvitations, type ReplyOutcome } from "./TeamInvitationsContext";
import type { Notice } from "./types";
import styles from "./Team.module.scss";

interface Props {
  hasTeam: boolean;
  onJoined: (organizationID: string) => void;
}

const TeamInvitationsSection = ({ hasTeam, onJoined }: Props) => {
  const { state, invitations, busyID, refetch, accept, decline } = useTeamInvitations();
  const [notice, setNotice] = useState<Notice | null>(null);
  const [armed, setArmed] = useState<string | null>(null);

  const view = inviteSectionView(state, invitations.length, hasTeam, notice !== null);
  if (view === "hidden") return null;

  const settle = (outcome: ReplyOutcome) => {
    setArmed(null);
    if (outcome.kind === "joined") {
      setNotice({ tone: "ok", text: joinedMessage(outcome.invitation.organizationName, roleLabel(outcome.invitation.role)) });
      onJoined(outcome.invitation.organizationID);
    } else if (outcome.kind === "declined") {
      setNotice({ tone: "ok", text: declinedMessage(outcome.invitation.organizationName) });
    } else {
      setNotice({ tone: "error", text: outcome.message });
    }
  };

  return (
    <section aria-labelledby="team-invitations-heading" className={styles.panel}>
      <div className={styles.sectionHead}>
        <div>
          <h3 id="team-invitations-heading">Your team invitations</h3>
          <p className={styles.intro}>
            Teams that invited the email you signed in with. Declining removes the invitation, and the team has to invite you again.
          </p>
        </div>
        <button type="button" className={styles.ghostButton} disabled={busyID !== null} onClick={() => void refetch()}>
          Refresh
        </button>
      </div>
      {notice && (
        <p role="status" className={notice.tone === "ok" ? styles.success : styles.error}>
          {notice.text}
        </p>
      )}
      {view === "message" && <p className={styles.error}>{inboxMessage(state)}</p>}
      {view === "loading" && <p className={styles.emptyState}>Loading team invitations</p>}
      {view === "list" && (
        <ul className={styles.rows}>
          {invitations.map((invitation) => {
            const confirming = armed === invitation.id;
            const summary = roleSummary(invitation.role);
            return (
              <li key={invitation.id} className={styles.row}>
                <div className={styles.rowMain}>
                  <p className={styles.rowTitle}>{invitation.organizationName}</p>
                  <div className={styles.chipRow}>
                    <span className={`${styles.badge} ${styles.badgeRole}`}>{roleLabel(invitation.role)}</span>
                    {formatDate(invitation.expiresAt) && (
                      <span className={styles.rowMeta}>Expires {formatDate(invitation.expiresAt)}</span>
                    )}
                  </div>
                  {summary && <p className={styles.rowSub}>{summary}</p>}
                  {confirming && <p className={styles.hint}>{joinConfirmMessage(invitation.organizationName)}</p>}
                </div>
                <div className={styles.rowActions}>
                  {confirming ? (
                    <>
                      <button
                        type="button"
                        className={styles.smallButton}
                        disabled={busyID !== null}
                        onClick={async () => settle(await accept(invitation))}
                      >
                        {busyID === invitation.id ? "Joining" : "Confirm join"}
                      </button>
                      <button type="button" className={styles.ghostButton} disabled={busyID !== null} onClick={() => setArmed(null)}>
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className={styles.smallButton}
                        disabled={busyID !== null}
                        aria-label={`Join ${invitation.organizationName}`}
                        onClick={() => setArmed(invitation.id)}
                      >
                        Join team
                      </button>
                      <ConfirmButton
                        label="Decline"
                        confirmLabel="Confirm decline"
                        ariaLabel={`Decline invitation to ${invitation.organizationName}`}
                        disabled={busyID !== null}
                        onConfirm={async () => settle(await decline(invitation))}
                      />
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default TeamInvitationsSection;
