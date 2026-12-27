import { useState } from "react";
import { useOrgInvitations } from "@hooks";
import { roleLabel } from "../../../lib/teamAccess";
import ConfirmButton from "./ConfirmButton";
import { formatDate } from "./format";
import type { Notice, TeamContext } from "./types";
import styles from "./Team.module.scss";

interface Props {
  ctx: TeamContext;
  invites: ReturnType<typeof useOrgInvitations>;
}

const InvitationsTab = ({ ctx, invites }: Props) => {
  const { invitations, isLoading, error, revoke } = invites;
  const [notice, setNotice] = useState<Notice | null>(null);

  return (
    <section aria-labelledby="invitations-heading">
      <div className={styles.sectionHead}>
        <div>
          <h3 id="invitations-heading">Pending invitations</h3>
          <p className={styles.intro}>People you've invited who haven't joined yet. Invite someone from the Members tab.</p>
        </div>
      </div>
      {notice && (
        <p role="status" className={notice.tone === "ok" ? styles.success : styles.error}>
          {notice.text}
        </p>
      )}
      {error && <p className={styles.error}>{error}</p>}
      {isLoading ? (
        <p className={styles.emptyState}>Loading invitations</p>
      ) : invitations.length === 0 ? (
        <p className={styles.emptyState}>No pending invitations.</p>
      ) : (
        <ul className={styles.rows}>
          {invitations.map((invitation) => (
            <li key={invitation.id} className={styles.row}>
              <div className={styles.rowMain}>
                <p className={styles.rowTitle}>{invitation.email}</p>
                <div className={styles.chipRow}>
                  <span className={`${styles.badge} ${styles.badgeRole}`}>{roleLabel(invitation.role)}</span>
                  {formatDate(invitation.expiresAt) && (
                    <span className={styles.rowMeta}>Expires {formatDate(invitation.expiresAt)}</span>
                  )}
                </div>
              </div>
              {ctx.canManageMembers && (
                <div className={styles.rowActions}>
                  <ConfirmButton
                    label="Revoke"
                    confirmLabel="Confirm revoke"
                    onConfirm={async () => {
                      const result = await revoke(invitation.id);
                      setNotice(
                        result.ok
                          ? { tone: "ok", text: `Revoked the invitation for ${invitation.email}.` }
                          : { tone: "error", text: result.message },
                      );
                    }}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default InvitationsTab;
