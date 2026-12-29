import { useEffect, useRef, useState } from "react";
import { CREATE_WORKSPACE_INVITE, REVOKE_WORKSPACE_INVITE } from "../../../api";
import { useWorkspaceInvites } from "../../../hooks/useWorkspaceInvites";
import { requestOrg } from "../../../lib/orgRequest";
import { COPY_FAILED, INVITE_ROLES, inviteBody, inviteState, inviteUses, isClusterRole, roleOptionLabel } from "../../../lib/workspaceManage";
import type { ClusterRole, WorkspaceInvite } from "../../../types/workspace";
import ConfirmButton from "../Team/ConfirmButton";
import { formatDate } from "../Team/format";
import type { Notice } from "../Team/types";
import team from "../Team/Team.module.scss";
import styles from "./Workspace.module.scss";

interface Props {
  clusterID: string;
}

interface RowProps {
  invite: WorkspaceInvite;
  busy: boolean;
  onRevoke: (invite: WorkspaceInvite) => Promise<void>;
  onCopyFailed: () => void;
}

const InviteRow = ({ invite, busy, onRevoke, onCopyFailed }: RowProps) => {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const state = inviteState(invite, new Date());
  const active = state === "active";

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(invite.code);
    } catch {
      onCopyFailed();
      return;
    }
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <li className={`${team.row} ${active ? "" : styles.revoked}`}>
      <div className={team.rowMain}>
        <p className={team.rowTitle}>
          <span className={styles.code}>{invite.code}</span>
        </p>
        <div className={team.chipRow}>
          <span className={`${team.badge} ${team.badgeRole}`}>{roleOptionLabel(invite.role)}</span>
          {!active && <span className={team.chip}>{state === "revoked" ? "Revoked" : state === "expired" ? "Expired" : "Used up"}</span>}
          <span className={team.rowMeta}>{inviteUses(invite)}</span>
          <span className={team.rowMeta}>{invite.expiresAt && formatDate(invite.expiresAt) ? `Expires ${formatDate(invite.expiresAt)}` : "No expiry"}</span>
        </div>
      </div>
      {active && (
        <div className={team.rowActions}>
          <button type="button" className={team.smallButton} aria-label={`Copy invite code ${invite.code}`} onClick={() => void copy()}>
            {copied ? "Copied" : "Copy"}
          </button>
          <ConfirmButton
            label={busy ? "Revoking…" : "Revoke"}
            confirmLabel="Revoke"
            ariaLabel={`Revoke invite code ${invite.code}`}
            disabled={busy}
            onConfirm={() => onRevoke(invite)}
          />
        </div>
      )}
    </li>
  );
};

const WorkspaceInvites = ({ clusterID }: Props) => {
  const { invites, isLoading, error, refetch } = useWorkspaceInvites(clusterID, true);
  const [role, setRole] = useState<ClusterRole>("basic");
  const [maxUses, setMaxUses] = useState("");
  const [hours, setHours] = useState("");
  const [busy, setBusy] = useState(false);
  const [revokingID, setRevokingID] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const create = async () => {
    const parsed = inviteBody(role, maxUses, hours);
    if (!parsed.ok) {
      setNotice({ tone: "error", text: parsed.error });
      return;
    }
    setBusy(true);
    setNotice(null);
    const result = await requestOrg<WorkspaceInvite>(CREATE_WORKSPACE_INVITE(clusterID, parsed.body));
    if (result.ok) {
      await refetch();
      setMaxUses("");
      setHours("");
      setNotice({ tone: "ok", text: result.data?.code ? `Invite code ${result.data.code} created.` : "Invite code created." });
    } else {
      setNotice({ tone: "error", text: result.message });
    }
    setBusy(false);
  };

  const revoke = async (invite: WorkspaceInvite) => {
    setRevokingID(invite.id);
    setNotice(null);
    const result = await requestOrg(REVOKE_WORKSPACE_INVITE(clusterID, invite.id));
    await refetch();
    setNotice(result.ok ? { tone: "ok", text: `Revoked ${invite.code}.` } : { tone: "error", text: result.message });
    setRevokingID(null);
  };

  return (
    <section aria-labelledby="workspace-invites-heading">
      <h3 id="workspace-invites-heading" className={team.subhead}>
        Invite codes
      </h3>
      <p className={team.intro}>Share a code so someone can join this Workspace with the role you pick.</p>

      <form
        className={team.panel}
        aria-label="New invite code"
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
      >
        <div className={team.formRow}>
          <div className={team.formField}>
            <label htmlFor="workspace-invite-role">Role</label>
            <select
              id="workspace-invite-role"
              value={role}
              disabled={busy}
              onChange={(event) => {
                if (isClusterRole(event.target.value)) setRole(event.target.value);
              }}
            >
              {INVITE_ROLES.map((option) => (
                <option key={option} value={option}>
                  {roleOptionLabel(option)}
                </option>
              ))}
            </select>
          </div>
          <div className={team.formField}>
            <label htmlFor="workspace-invite-uses">Max uses (optional)</label>
            <input id="workspace-invite-uses" inputMode="numeric" value={maxUses} placeholder="Unlimited" disabled={busy} onChange={(event) => setMaxUses(event.target.value)} />
          </div>
          <div className={team.formField}>
            <label htmlFor="workspace-invite-hours">Expires in hours (optional)</label>
            <input id="workspace-invite-hours" inputMode="numeric" value={hours} placeholder="Never" disabled={busy} onChange={(event) => setHours(event.target.value)} />
          </div>
        </div>
        <div className={team.formActions}>
          <button type="submit" className={team.primaryButton} disabled={busy}>
            {busy ? "Creating…" : "Create invite code"}
          </button>
        </div>
      </form>

      {notice && (
        <p role={notice.tone === "ok" ? "status" : "alert"} className={notice.tone === "ok" ? team.success : team.error}>
          {notice.text}
        </p>
      )}
      {error && (
        <p role="alert" className={team.error}>
          {error}
        </p>
      )}
      {isLoading && invites.length === 0 && <p role="status" className={team.hint}>Loading invite codes…</p>}

      {invites.length > 0 && (
        <ul className={team.rows}>
          {invites.map((invite) => (
            <InviteRow
              key={invite.id}
              invite={invite}
              busy={revokingID === invite.id}
              onRevoke={revoke}
              onCopyFailed={() => setNotice({ tone: "error", text: COPY_FAILED })}
            />
          ))}
        </ul>
      )}
      {!isLoading && !error && invites.length === 0 && <p className={team.hint}>No invite codes yet.</p>}
    </section>
  );
};

export default WorkspaceInvites;
