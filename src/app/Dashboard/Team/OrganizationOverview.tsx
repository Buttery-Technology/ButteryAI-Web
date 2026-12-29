import { useState } from "react";
import { useOrganizations, useOrgMembers, useUserContext } from "@hooks";
import { DELETE_ORGANIZATION, TRANSFER_ORGANIZATION, UPDATE_ORGANIZATION } from "../../../api";
import { requestOrg } from "../../../lib/orgRequest";
import {
  accessLabel,
  canEditOrg,
  canSaveOrg,
  DELETE_MESSAGE,
  deleteTitle,
  isOrgOwner,
  NO_ELIGIBLE_MEMBERS,
  normalizeAccess,
  ORG_ACCESS_OPTIONS,
  orgChanges,
  transferCandidates,
  transferPrompt,
} from "../../../lib/orgManage";
import type { OrganizationSummary } from "../../../types/org";
import type { OrgAccess } from "../../../types/workspace";
import { formatDate } from "./format";
import type { Notice, TeamContext } from "./types";
import styles from "./Team.module.scss";

interface Props {
  org: OrganizationSummary;
  ctx: TeamContext;
  onNotice: (notice: Notice | null) => void;
  onRoleChanged: () => void;
}

type Panel = "none" | "transfer" | "delete";

const TransferPanel = ({ org, ctx, onNotice, onRoleChanged, onClose }: Props & { onClose: () => void }) => {
  const { refreshUser } = useUserContext();
  const { refetch } = useOrganizations();
  const { members, isLoading, error } = useOrgMembers(org.id);
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const candidates = transferCandidates(members, ctx.userID);

  const transfer = async () => {
    const target = candidates.find((member) => member.id === selected);
    if (!target) return;
    setBusy(true);
    setFailure(null);
    const result = await requestOrg(TRANSFER_ORGANIZATION(org.id, target.id));
    if (!result.ok) {
      setFailure(result.message);
      setBusy(false);
      return;
    }
    await Promise.all([refetch(), refreshUser()]);
    onRoleChanged();
    setBusy(false);
    onNotice({ tone: "ok", text: `Ownership of ${org.name} transferred to ${target.name || target.email}.` });
    onClose();
  };

  return (
    <div className={styles.panel} role="group" aria-labelledby={`transfer-${org.id}`}>
      <h4 id={`transfer-${org.id}`}>Transfer Ownership</h4>
      <p className={styles.intro}>{transferPrompt(org.name)}</p>
      {isLoading ? (
        <p className={styles.hint}>Loading members…</p>
      ) : error ? (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      ) : candidates.length === 0 ? (
        <p className={styles.hint}>{NO_ELIGIBLE_MEMBERS}</p>
      ) : (
        <fieldset className={styles.permissionFieldset} disabled={busy}>
          <legend className={styles.srOnly}>New owner</legend>
          {candidates.map((member) => (
            <label key={member.id} className={styles.checkRow}>
              <input type="radio" name={`new-owner-${org.id}`} value={member.id} checked={selected === member.id} onChange={() => setSelected(member.id)} />
              <span>
                {member.name || member.email}
                {member.name && <span className={styles.rowMeta}> · {member.email}</span>}
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {failure && (
        <p role="alert" className={styles.error}>
          {failure}
        </p>
      )}
      <div className={styles.formActions}>
        <button type="button" className={styles.primaryButton} disabled={busy || selected === ""} onClick={() => void transfer()}>
          {busy ? "Transferring…" : "Transfer"}
        </button>
        <button type="button" className={styles.ghostButton} disabled={busy} onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  );
};

const DeletePanel = ({ org, onNotice, onClose }: Pick<Props, "org" | "onNotice"> & { onClose: () => void }) => {
  const { refreshUser } = useUserContext();
  const { refetch } = useOrganizations();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const remove = async () => {
    setBusy(true);
    setFailure(null);
    const result = await requestOrg(DELETE_ORGANIZATION(org.id));
    if (!result.ok) {
      setFailure(result.message);
      setBusy(false);
      return;
    }
    await Promise.all([refetch(), refreshUser()]);
    setBusy(false);
    onNotice({ tone: "ok", text: `Deleted ${org.name}.` });
    onClose();
  };

  return (
    <div className={styles.panel} role="alertdialog" aria-labelledby={`delete-${org.id}`} aria-describedby={`delete-body-${org.id}`}>
      <h4 id={`delete-${org.id}`}>{deleteTitle(org.name)}</h4>
      <p id={`delete-body-${org.id}`} className={styles.intro}>
        {DELETE_MESSAGE}
      </p>
      {failure && (
        <p role="alert" className={styles.error}>
          {failure}
        </p>
      )}
      <div className={styles.formActions}>
        <button type="button" className={styles.dangerButton} disabled={busy} onClick={() => void remove()}>
          {busy ? "Deleting…" : "Delete"}
        </button>
        <button type="button" className={styles.ghostButton} disabled={busy} onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  );
};

const OrganizationOverview = ({ org, ctx, onNotice, onRoleChanged }: Props) => {
  const { refetch } = useOrganizations();
  const [name, setName] = useState(org.name);
  const [access, setAccess] = useState<OrgAccess>(normalizeAccess(org.access));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>("none");
  const editable = canEditOrg(ctx.role);
  const owner = isOrgOwner(ctx.role);
  const created = formatDate(org.createdAt);

  const save = async () => {
    setBusy(true);
    setError(null);
    onNotice(null);
    const result = await requestOrg(UPDATE_ORGANIZATION(org.id, orgChanges(org, name, access)));
    if (!result.ok) {
      setError(result.message);
      setBusy(false);
      await refetch();
      return;
    }
    await refetch();
    setBusy(false);
    onNotice({ tone: "ok", text: "Organization saved." });
  };

  return (
    <section aria-labelledby={`org-overview-${org.id}`}>
      <div className={styles.sectionHead}>
        <div>
          <h3 id={`org-overview-${org.id}`}>{org.name}</h3>
          {created && <p className={styles.intro}>Created {created}</p>}
        </div>
      </div>

      {editable ? (
        <form
          className={styles.panel}
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <div className={styles.formRow}>
            <div className={styles.formField}>
              <label htmlFor={`org-name-${org.id}`}>Organization name</label>
              <input id={`org-name-${org.id}`} value={name} maxLength={255} disabled={busy} onChange={(event) => setName(event.target.value)} />
            </div>
            <div className={styles.formField}>
              <label htmlFor={`org-access-${org.id}`}>Access</label>
              <select id={`org-access-${org.id}`} value={access} disabled={busy} onChange={(event) => setAccess(event.target.value as OrgAccess)}>
                {ORG_ACCESS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
          <div className={styles.formActions}>
            <button type="submit" className={styles.primaryButton} disabled={busy || !canSaveOrg(org, name, access)}>
              {busy ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      ) : (
        <div className={styles.panel}>
          <p className={styles.rowTitle}>{org.name}</p>
          <p className={styles.rowSub}>{accessLabel(org.access)}</p>
        </div>
      )}

      {owner && (
        <>
          <h4 className={styles.subhead}>Actions</h4>
          {panel === "none" && (
            <div className={styles.formActions}>
              <button type="button" className={styles.ghostButton} onClick={() => setPanel("transfer")}>
                Transfer Ownership…
              </button>
              <button type="button" className={styles.dangerButton} onClick={() => setPanel("delete")}>
                Delete Organization
              </button>
            </div>
          )}
          {panel === "transfer" && (
            <TransferPanel org={org} ctx={ctx} onNotice={onNotice} onRoleChanged={onRoleChanged} onClose={() => setPanel("none")} />
          )}
          {panel === "delete" && <DeletePanel org={org} onNotice={onNotice} onClose={() => setPanel("none")} />}
        </>
      )}
    </section>
  );
};

export default OrganizationOverview;
