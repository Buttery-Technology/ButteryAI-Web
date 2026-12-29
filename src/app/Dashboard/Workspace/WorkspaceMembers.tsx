import { useState } from "react";
import { REMOVE_WORKSPACE_MEMBER, UPDATE_WORKSPACE_MEMBER } from "../../../api";
import { requestOrg } from "../../../lib/orgRequest";
import { CLUSTER_ROLES, isClusterRole, MEMBERS_UNAVAILABLE, roleOptionLabel } from "../../../lib/workspaceManage";
import type { ClusterRole, WorkspaceMember } from "../../../types/workspace";
import ConfirmButton from "../Team/ConfirmButton";
import { formatDate } from "../Team/format";
import type { Notice } from "../Team/types";
import team from "../Team/Team.module.scss";

interface Props {
  clusterID: string;
  userID: string;
  members: WorkspaceMember[];
  isLoading: boolean;
  error: string | null;
  forbidden: boolean;
  canManage: boolean;
  onChanged: () => Promise<unknown>;
}

const WorkspaceMembers = ({ clusterID, userID, members, isLoading, error, forbidden, canManage, onChanged }: Props) => {
  const [busyID, setBusyID] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const isSelf = (member: WorkspaceMember) => member.userID.toLowerCase() === userID.toLowerCase();

  const changeRole = async (member: WorkspaceMember, role: ClusterRole) => {
    setBusyID(member.userID);
    setNotice(null);
    const result = await requestOrg(UPDATE_WORKSPACE_MEMBER(clusterID, member.userID, { role }));
    await onChanged();
    setNotice(
      result.ok
        ? { tone: "ok", text: `Updated ${member.name || member.email}.` }
        : { tone: "error", text: result.message },
    );
    setBusyID(null);
  };

  const remove = async (member: WorkspaceMember) => {
    setBusyID(member.userID);
    setNotice(null);
    const result = await requestOrg(REMOVE_WORKSPACE_MEMBER(clusterID, member.userID));
    await onChanged();
    setNotice(
      result.ok
        ? { tone: "ok", text: `Removed ${member.name || member.email}.` }
        : { tone: "error", text: result.message },
    );
    setBusyID(null);
  };

  return (
    <section aria-labelledby="workspace-members-heading">
      <h3 id="workspace-members-heading" className={team.subhead}>
        {forbidden ? "Members" : `Members (${members.length})`}
      </h3>

      {notice && (
        <p role={notice.tone === "ok" ? "status" : "alert"} className={notice.tone === "ok" ? team.success : team.error}>
          {notice.text}
        </p>
      )}

      {isLoading && members.length === 0 && <p role="status" className={team.hint}>Loading members…</p>}
      {forbidden && <p className={team.hint}>{MEMBERS_UNAVAILABLE}</p>}
      {error && !forbidden && (
        <p role="alert" className={team.error}>
          {error}
        </p>
      )}

      {members.length > 0 && (
        <ul className={team.rows}>
          {members.map((member) => {
            const self = isSelf(member);
            const editable = canManage && !self;
            const label = member.name || member.email;
            const busy = busyID === member.userID;
            return (
              <li key={member.userID} className={team.row}>
                <div className={team.rowMain}>
                  <p className={team.rowTitle}>
                    {label}
                    {self && <span className={team.selfTag}>You</span>}
                  </p>
                  {member.name && <p className={team.rowSub}>{member.email}</p>}
                  <div className={team.chipRow}>
                    {!editable && <span className={`${team.badge} ${team.badgeRole}`}>{roleOptionLabel(member.role)}</span>}
                    {member.isDefault && <span className={team.chip}>Default</span>}
                    {formatDate(member.joinedAt) && <span className={team.rowMeta}>Joined {formatDate(member.joinedAt)}</span>}
                  </div>
                </div>
                {editable && (
                  <div className={team.rowActions}>
                    <select
                      aria-label={`Role for ${label}`}
                      value={member.role}
                      disabled={busy}
                      onChange={(event) => {
                        if (isClusterRole(event.target.value)) void changeRole(member, event.target.value);
                      }}
                    >
                      {CLUSTER_ROLES.map((role) => (
                        <option key={role} value={role}>
                          {roleOptionLabel(role)}
                        </option>
                      ))}
                    </select>
                    <ConfirmButton
                      label={busy ? "Working…" : "Remove"}
                      confirmLabel="Remove"
                      ariaLabel={`Remove ${label}`}
                      disabled={busy}
                      onConfirm={() => remove(member)}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default WorkspaceMembers;
