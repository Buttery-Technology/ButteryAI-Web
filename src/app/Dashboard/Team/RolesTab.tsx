import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { useOrgRoles } from "@hooks";
import {
  BUILT_IN_ROLES,
  BUILT_IN_ROLE_LABELS,
  BUILT_IN_ROLE_ORDER,
  ORG_PERMISSIONS,
  PERMISSION_CATEGORIES,
  editorPermissionKeys,
  permissionLabel,
} from "../../../lib/teamAccess";
import type { OrgCustomRole } from "../../../types/org";
import ConfirmButton from "./ConfirmButton";
import PermissionPicker from "./PermissionPicker";
import type { Notice, TeamContext } from "./types";
import styles from "./Team.module.scss";

interface Props {
  ctx: TeamContext;
  roles: ReturnType<typeof useOrgRoles>;
}

interface EditorProps {
  ctx: TeamContext;
  role: OrgCustomRole | null;
  onSave: (name: string, permissions: string[] | undefined) => Promise<Notice>;
  onClose: () => void;
}

const sameSet = (a: ReadonlySet<string>, b: ReadonlySet<string>) => a.size === b.size && [...a].every((k) => b.has(k));

const RoleEditor = ({ ctx, role, onSave, onClose }: EditorProps) => {
  const isOwner = ctx.role === "owner";
  const available = editorPermissionKeys(ctx.permissions);
  const availableSet = new Set(available);
  const original = new Set((role?.permissions ?? []).filter((k) => availableSet.has(k)));
  const locked = (role?.permissions ?? []).filter((k) => !availableSet.has(k));

  const [name, setName] = useState(role?.name ?? "");
  const [selected, setSelected] = useState<Set<string>>(new Set(original));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const changed = !sameSet(selected, original);
  const droppedLocked = role !== null && changed && locked.length > 0;

  const toggle = (key: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    setMessage(null);
    const permissions = role === null || changed ? available.filter((k) => selected.has(k)) : undefined;
    const outcome = await onSave(name.trim(), permissions);
    setSaving(false);
    if (outcome.tone === "ok") onClose();
    else setMessage(outcome.text);
  };

  return (
    <form className={styles.panel} onSubmit={submit}>
      <h4>{role ? `Edit ${role.name}` : "New custom role"}</h4>
      {message && <p className={styles.error}>{message}</p>}
      <div className={styles.formField}>
        <label htmlFor="team-role-name">Name</label>
        <input
          id="team-role-name"
          value={name}
          maxLength={64}
          placeholder="Support reviewer"
          onChange={(e) => setName(e.target.value)}
          required
        />
      </div>
      <PermissionPicker available={available} locked={isOwner ? [] : locked} selected={selected} onToggle={toggle} />
      {droppedLocked && (
        <p className={styles.warning}>
          Saving this change removes {locked.map(permissionLabel).join(", ")} from the role.
        </p>
      )}
      <div className={styles.formActions}>
        <button type="submit" className={styles.primaryButton} disabled={saving || !name.trim()}>
          {saving ? "Saving" : role ? "Save role" : "Create role"}
        </button>
        <button type="button" className={styles.ghostButton} onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  );
};

const RolesTab = ({ ctx, roles }: Props) => {
  const { roles: customRoles, isLoading, error, createRole, updateRole, deleteRole } = roles;
  const [editing, setEditing] = useState<OrgCustomRole | "new" | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const save = async (name: string, permissions: string[] | undefined): Promise<Notice> => {
    if (editing === "new") {
      const result = await createRole(name, permissions ?? []);
      if (result.ok) setNotice({ tone: "ok", text: `Created ${name}.` });
      return result.ok ? { tone: "ok", text: "" } : { tone: "error", text: result.message };
    }
    if (editing === null) return { tone: "error", text: "Nothing to save." };
    const result = await updateRole(editing.id, permissions === undefined ? { name } : { name, permissions });
    if (result.ok) setNotice({ tone: "ok", text: `Saved ${name}.` });
    return result.ok ? { tone: "ok", text: "" } : { tone: "error", text: result.message };
  };

  const remove = async (role: OrgCustomRole) => {
    const result = await deleteRole(role.id);
    setNotice(result.ok ? { tone: "ok", text: `Deleted ${role.name}.` } : { tone: "error", text: result.message });
  };

  return (
    <section aria-labelledby="roles-heading">
      <div className={styles.sectionHead}>
        <div>
          <h3 id="roles-heading">Roles</h3>
          <p className={styles.intro}>
            Every member has one built-in role. <Link to="/guides/team-members-and-roles/">Learn about members and roles</Link>
          </p>
        </div>
      </div>

      <h4 className={styles.subhead}>Built-in roles</h4>
      <div className={styles.matrixWrap}>
        <table className={styles.matrix}>
          <thead>
            <tr>
              <th scope="col">Permission</th>
              {BUILT_IN_ROLE_ORDER.map((role) => (
                <th key={role} scope="col">{BUILT_IN_ROLE_LABELS[role]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PERMISSION_CATEGORIES.map((category) => (
              <MatrixGroup key={category} category={category} />
            ))}
          </tbody>
        </table>
      </div>

      <h4 className={styles.subhead}>Custom roles</h4>
      {notice && (
        <p role="status" className={notice.tone === "ok" ? styles.success : styles.error}>
          {notice.text}
        </p>
      )}
      {!ctx.customRolesEnabled ? (
        <div className={styles.lockedRow} aria-disabled="true">
          <span>Custom roles are available on Enterprise.</span>
          <Link to="/pricing">See plans</Link>
        </div>
      ) : (
        <>
          {error && <p className={styles.error}>{error}</p>}
          {editing ? (
            <RoleEditor
              key={editing === "new" ? "new" : editing.id}
              ctx={ctx}
              role={editing === "new" ? null : editing}
              onSave={save}
              onClose={() => setEditing(null)}
            />
          ) : (
            ctx.canManageRoles && (
              <button type="button" className={styles.primaryButton} onClick={() => { setNotice(null); setEditing("new"); }}>
                New custom role
              </button>
            )
          )}
          {isLoading ? (
            <p className={styles.emptyState}>Loading roles</p>
          ) : customRoles.length === 0 ? (
            <p className={styles.emptyState}>No custom roles yet.</p>
          ) : (
            <ul className={styles.rows}>
              {customRoles.map((role) => (
                <li key={role.id} className={styles.row}>
                  <div className={styles.rowMain}>
                    <p className={styles.rowTitle}>{role.name}</p>
                    <p className={styles.rowSub}>
                      {role.permissions.length} {role.permissions.length === 1 ? "permission" : "permissions"}
                    </p>
                    <div className={styles.chipRow}>
                      {role.permissions.slice(0, 6).map((key) => (
                        <span key={key} className={styles.chip}>{permissionLabel(key)}</span>
                      ))}
                      {role.permissions.length > 6 && <span className={styles.rowMeta}>+{role.permissions.length - 6} more</span>}
                    </div>
                  </div>
                  {ctx.canManageRoles && (
                    <div className={styles.rowActions}>
                      <button
                        type="button"
                        className={styles.smallButton}
                        onClick={() => { setNotice(null); setEditing(role); }}
                      >
                        Edit
                      </button>
                      <ConfirmButton label="Delete" confirmLabel="Confirm delete" onConfirm={() => remove(role)} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
};

const MatrixGroup = ({ category }: { category: string }) => (
  <>
    <tr className={styles.matrixCategory}>
      <th colSpan={1 + BUILT_IN_ROLE_ORDER.length} scope="colgroup">{category}</th>
    </tr>
    {ORG_PERMISSIONS.filter((p) => p.category === category).map((p) => (
      <tr key={p.key}>
        <th scope="row">{p.label}</th>
        {BUILT_IN_ROLE_ORDER.map((role) => {
          const has = BUILT_IN_ROLES[role].includes(p.key);
          return (
            <td key={role} className={has ? styles.matrixYes : styles.matrixNo}>
              <span aria-hidden="true">{has ? "\u2713" : "\u2013"}</span>
              <span className={styles.srOnly}>{has ? "Yes" : "No"}</span>
            </td>
          );
        })}
      </tr>
    ))}
  </>
);

export default RolesTab;
