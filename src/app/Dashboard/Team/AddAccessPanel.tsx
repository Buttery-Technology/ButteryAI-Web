import { FormEvent, useEffect, useState } from "react";
import { useGrantableResources } from "@hooks";
import type { OrgResult } from "../../../lib/orgRequest";
import {
  RESOURCE_TYPES,
  RESOURCE_TYPE_LABELS,
  can,
  grantChoices,
  memberBaseline,
  roleLabel,
  type ResourceType,
} from "../../../lib/teamAccess";
import type { OrgCustomRole, OrgMember } from "../../../types/org";
import type { TeamContext } from "./types";
import styles from "./Team.module.scss";

interface Props {
  ctx: TeamContext;
  members: OrgMember[];
  customRoles: OrgCustomRole[];
  fixedTarget?: { type: ResourceType; id: string };
  onCreate: (type: string, resourceID: string, userID: string, permission: string) => Promise<OrgResult<unknown>>;
  onCreated: (message: string) => void;
  onCancel?: () => void;
}

const AddAccessPanel = ({ ctx, members, customRoles, fixedTarget, onCreate, onCreated, onCancel }: Props) => {
  const [type, setType] = useState<ResourceType>(fixedTarget?.type ?? "node");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [picked, setPicked] = useState("");
  const [manualID, setManualID] = useState("");
  const [userID, setUserID] = useState("");
  const [permission, setPermission] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const grantable = useGrantableResources(ctx.orgID, type, debounced, !fixedTarget);
  const manual = !fixedTarget && grantable.unsupported;
  const pickedItem = grantable.items.find((item) => item.id === picked);
  const resourceID = fixedTarget ? fixedTarget.id : manual ? manualID.trim() : (pickedItem?.id ?? "");
  const resourceName = pickedItem ? pickedItem.name || pickedItem.id : resourceID;
  const activeType = fixedTarget?.type ?? type;

  const member = members.find((m) => m.id === userID);
  const baseline = member ? memberBaseline(member, customRoles) : new Set<string>();
  const isOwner = ctx.role === "owner";
  const choices = grantChoices(activeType, baseline).map((choice) => {
    const lacking = !isOwner && !can(ctx.permissions, choice.key);
    const reason = choice.blockedReason ?? (choice.included ? "Included in role" : lacking ? "You don't hold this permission" : null);
    return { ...choice, reason };
  });
  const chosen = choices.find((c) => c.key === permission && c.reason === null);
  const canSubmit = !!resourceID && !!userID && !!chosen && !saving;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !chosen) return;
    setSaving(true);
    setMessage(null);
    const result = await onCreate(activeType, resourceID, userID, chosen.key);
    setSaving(false);
    if (result.ok) {
      setPermission("");
      setPicked("");
      onCreated(`Granted ${chosen.label.toLowerCase()} on ${resourceName} to ${member?.name || member?.email || "the member"}.`);
    } else {
      setMessage(result.message);
    }
  };

  return (
    <form className={styles.panel} onSubmit={submit}>
      <h4>Add access</h4>
      {message && <p className={styles.error}>{message}</p>}
      {manual && (
        <p className={styles.hint}>This server can't list resources yet, so enter the resource ID instead.</p>
      )}
      <div className={styles.formRow}>
        {!fixedTarget && (
          <div className={styles.formField}>
            <label htmlFor="team-access-type">Resource type</label>
            <select
              id="team-access-type"
              value={type}
              onChange={(e) => {
                setType(e.target.value as ResourceType);
                setPicked("");
                setPermission("");
              }}
            >
              {RESOURCE_TYPES.map((t) => (
                <option key={t} value={t}>{RESOURCE_TYPE_LABELS[t].singular}</option>
              ))}
            </select>
          </div>
        )}
        <div className={styles.formField}>
          <label htmlFor="team-access-member">Member</label>
          <select
            id="team-access-member"
            value={userID}
            onChange={(e) => {
              setUserID(e.target.value);
              setPermission("");
            }}
          >
            <option value="">Choose a member</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>{`${m.name || m.email} (${roleLabel(m.role)})`}</option>
            ))}
          </select>
        </div>
      </div>

      {!fixedTarget &&
        (manual ? (
          <div className={styles.formField}>
            <label htmlFor="team-access-id">Resource ID</label>
            <input id="team-access-id" value={manualID} onChange={(e) => setManualID(e.target.value)} placeholder="Paste the resource ID" />
          </div>
        ) : (
          <div className={styles.formRow}>
            <div className={styles.formField}>
              <label htmlFor="team-access-search">Find {RESOURCE_TYPE_LABELS[type].singular.toLowerCase()}</label>
              <input
                id="team-access-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name"
              />
            </div>
            <div className={styles.formField}>
              <label htmlFor="team-access-resource">{RESOURCE_TYPE_LABELS[type].singular}</label>
              <select id="team-access-resource" value={pickedItem?.id ?? ""} onChange={(e) => setPicked(e.target.value)}>
                <option value="">{grantable.isLoading ? "Loading" : grantable.items.length === 0 ? "No matches" : "Choose one"}</option>
                {grantable.items.map((item) => (
                  <option key={item.id} value={item.id}>{item.name || item.id}</option>
                ))}
              </select>
              {grantable.total > grantable.items.length && (
                <span className={styles.hint}>Showing {grantable.items.length} of {grantable.total}. Search to narrow.</span>
              )}
              {grantable.error && <span className={styles.errorInline}>{grantable.error}</span>}
            </div>
          </div>
        ))}

      <fieldset className={styles.permissionFieldset}>
        <legend>Permission</legend>
        {!userID && <p className={styles.hint}>Choose a member to see what they can be granted.</p>}
        {userID &&
          choices.map((choice) => (
            <label key={choice.key} className={`${styles.checkRow} ${choice.reason ? styles.checkDisabled : ""}`}>
              <input
                type="radio"
                name="team-grant-permission"
                value={choice.key}
                checked={chosen?.key === choice.key}
                disabled={choice.reason !== null}
                onChange={() => setPermission(choice.key)}
              />
              <span>{choice.label}</span>
              {choice.reason && <span className={styles.rowMeta}>{choice.reason}</span>}
            </label>
          ))}
      </fieldset>

      <div className={styles.formActions}>
        <button type="submit" className={styles.primaryButton} disabled={!canSubmit}>
          {saving ? "Granting" : "Grant access"}
        </button>
        {onCancel && (
          <button type="button" className={styles.ghostButton} onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
};

export default AddAccessPanel;
