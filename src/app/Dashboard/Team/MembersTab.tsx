import { FormEvent, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useOrgInvitations, useOrgMembers, useOrgRoles, useOrgSeats } from "@hooks";
import type { OrgResult } from "../../../lib/orgRequest";
import {
  assignableRoles,
  canAssignCustomRole,
  canEditMember,
  customRoleAllowed,
  roleLabel,
} from "../../../lib/teamAccess";
import type { OrgCustomRole, OrgMember } from "../../../types/org";
import ConfirmButton from "./ConfirmButton";
import { formatDate } from "./format";
import type { Notice, TeamContext } from "./types";
import { useClickAway } from "./useClickAway";
import styles from "./Team.module.scss";

interface Props {
  ctx: TeamContext;
  roles: ReturnType<typeof useOrgRoles>;
  invites: ReturnType<typeof useOrgInvitations>;
}

interface RowProps {
  member: OrgMember;
  ctx: TeamContext;
  customRoles: OrgCustomRole[];
  onUpdate: (userID: string, role: string, customRoleID?: string | null) => Promise<OrgResult<unknown>>;
  onRemove: (userID: string) => Promise<OrgResult<unknown>>;
  onNotice: (notice: Notice | null) => void;
}

const MemberRow = ({ member, ctx, customRoles, onUpdate, onRemove, onNotice }: RowProps) => {
  const isSelf = member.id === ctx.userID;
  const editable = ctx.canManageMembers && canEditMember(ctx.role, member.role, isSelf);
  const [pendingRole, setPendingRole] = useState<string | null>(null);
  const [pendingCustom, setPendingCustom] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLLIElement>(null);

  const role = pendingRole ?? member.role;
  const customID = pendingCustom ?? (customRoleAllowed(role) ? (member.customRoleID ?? "") : "");
  const dirty = pendingRole !== null || pendingCustom !== null;
  const reset = () => {
    setPendingRole(null);
    setPendingCustom(null);
  };
  useClickAway(ref, dirty && !busy, reset);

  const roleOptions = assignableRoles(ctx.role) as string[];
  if (!roleOptions.includes(member.role)) roleOptions.unshift(member.role);
  const showCustom = ctx.customRolesEnabled && customRoles.length > 0 && customRoleAllowed(role);
  const customName = member.customRoleName ?? customRoles.find((r) => r.id === member.customRoleID)?.name;

  const effectiveCustom = ctx.customRolesEnabled && customRoleAllowed(role) && customID ? customID : undefined;
  const unchanged = role === member.role && (effectiveCustom ?? "") === (member.customRoleID ?? "");
  const showConfirm = dirty && !unchanged;
  const clearsCustom = showConfirm && !!member.customRoleID && effectiveCustom === undefined && pendingCustom === null;

  const apply = async () => {
    setBusy(true);
    const result = await onUpdate(member.id, role, effectiveCustom);
    setBusy(false);
    if (result.ok) {
      reset();
      onNotice({ tone: "ok", text: `Updated ${member.name || member.email}.` });
    } else {
      onNotice({ tone: "error", text: result.message });
    }
  };

  const remove = async () => {
    const result = await onRemove(member.id);
    onNotice(
      result.ok
        ? { tone: "ok", text: `Removed ${member.name || member.email}.` }
        : { tone: "error", text: result.message },
    );
  };

  return (
    <li ref={ref} className={styles.row}>
      <div className={styles.rowMain}>
        <p className={styles.rowTitle}>
          {member.name || member.email}
          {isSelf && <span className={styles.selfTag}>You</span>}
        </p>
        {member.name && <p className={styles.rowSub}>{member.email}</p>}
        <div className={styles.chipRow}>
          <span className={`${styles.badge} ${member.role === "owner" ? styles.badgeOwner : styles.badgeRole}`}>
            {roleLabel(member.role)}
          </span>
          {customName && <span className={`${styles.badge} ${styles.badgeCustom}`}>{customName}</span>}
          {formatDate(member.joinedAt) && <span className={styles.rowMeta}>Joined {formatDate(member.joinedAt)}</span>}
        </div>
      </div>
      {editable && (
        <div className={styles.rowActions}>
          <select
            aria-label={`Role for ${member.name || member.email}`}
            value={role}
            disabled={busy}
            onChange={(e) => {
              setPendingRole(e.target.value);
              setPendingCustom(null);
            }}
          >
            {roleOptions.map((r) => (
              <option key={r} value={r}>{roleLabel(r)}</option>
            ))}
          </select>
          {showCustom && (
            <select
              aria-label={`Custom role for ${member.name || member.email}`}
              value={customID}
              disabled={busy}
              onChange={(e) => setPendingCustom(e.target.value)}
            >
              <option value="">No custom role</option>
              {customRoles.map((r) => (
                <option
                  key={r.id}
                  value={r.id}
                  disabled={r.id !== member.customRoleID && !canAssignCustomRole(ctx.role, ctx.permissions, r.permissions)}
                >
                  {r.name}
                </option>
              ))}
            </select>
          )}
          {showConfirm && (
            <span className={styles.confirmGroup}>
              <button type="button" className={styles.smallButton} disabled={busy} onClick={apply}>
                {busy ? "Saving" : "Confirm"}
              </button>
              <button type="button" className={styles.ghostButton} disabled={busy} onClick={reset}>
                Cancel
              </button>
            </span>
          )}
          {!showConfirm && <ConfirmButton label="Remove" confirmLabel="Confirm remove" onConfirm={remove} />}
          {clearsCustom && <p className={styles.rowNote}>Changing the role clears the custom role.</p>}
        </div>
      )}
    </li>
  );
};

const MembersTab = ({ ctx, roles, invites }: Props) => {
  const { members, total, isLoading, error, updateMember, removeMember } = useOrgMembers(ctx.orgID);
  const { seats, refetch: refetchSeats } = useOrgSeats(ctx.orgID, ctx.canManageMembers);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("member");
  const [adding, setAdding] = useState(false);

  const viaInvitation = invites.available;
  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return members;
    return members.filter((m) => m.name.toLowerCase().includes(needle) || m.email.toLowerCase().includes(needle));
  }, [members, search]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const target = email.trim();
    if (!target || adding || !viaInvitation) return;
    setAdding(true);
    const result = await invites.invite(target, inviteRole);
    setAdding(false);
    if (result.ok) {
      void refetchSeats();
      setEmail("");
      setNotice({ tone: "ok", text: `Invitation created for ${target}.` });
    } else {
      setNotice({ tone: "error", text: result.message });
    }
  };

  const remove = async (userID: string) => {
    const result = await removeMember(userID);
    if (result.ok) void refetchSeats();
    return result;
  };

  const seatLine = seats
    ? [
        seats.cap != null ? `${seats.used} of ${seats.cap} seats used` : `${seats.used} ${seats.used === 1 ? "seat" : "seats"} used`,
        seats.pending > 0 ? `${seats.pending} pending` : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : null;

  return (
    <section aria-labelledby="members-heading">
      <div className={styles.sectionHead}>
        <div>
          <h3 id="members-heading">Members{total > 0 ? ` (${total})` : ""}</h3>
          <p className={styles.intro}>
            Roles set what each person can do across the team.{" "}
            <Link to="/guides/team-members-and-roles/">Learn about members and roles</Link>
          </p>
          {seatLine && <p className={styles.seatLine}>{seatLine}</p>}
          {ctx.canManageMembers && invites.featureOff && (
            <p className={styles.hint}>Invitations aren't turned on for this server yet.</p>
          )}
        </div>
        <input
          type="search"
          className={styles.search}
          placeholder="Search members"
          aria-label="Search members"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {notice && (
        <p role="status" className={notice.tone === "ok" ? styles.success : styles.error}>
          {notice.text}
        </p>
      )}
      {error && <p className={styles.error}>{error}</p>}

      {ctx.canManageMembers && viaInvitation && (
        <form className={styles.panel} onSubmit={submit}>
          <h4>Invite a member</h4>
          <div className={styles.formRow}>
            <div className={styles.formField}>
              <label htmlFor="team-add-email">Email</label>
              <input
                id="team-add-email"
                type="email"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className={styles.formField}>
              <label htmlFor="team-add-role">Role</label>
              <select id="team-add-role" value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}>
                {assignableRoles(ctx.role).map((r) => (
                  <option key={r} value={r}>{roleLabel(r)}</option>
                ))}
              </select>
            </div>
          </div>
          <p className={styles.hint}>The person accepts it from the Team page on the dashboard or in the ButteryAI app when they sign in with this email.</p>
          <button type="submit" className={styles.primaryButton} disabled={adding || invites.isLoading || !email.trim()}>
            {adding ? "Working" : "Create invitation"}
          </button>
        </form>
      )}

      {isLoading ? (
        <p className={styles.emptyState}>Loading members</p>
      ) : filtered.length === 0 ? (
        <p className={styles.emptyState}>{search ? "No members match that search." : "No members yet."}</p>
      ) : (
        <ul className={styles.rows}>
          {filtered.map((member) => (
            <MemberRow
              key={member.id}
              member={member}
              ctx={ctx}
              customRoles={roles.roles}
              onUpdate={updateMember}
              onRemove={remove}
              onNotice={setNotice}
            />
          ))}
        </ul>
      )}
    </section>
  );
};

export default MembersTab;
