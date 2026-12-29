import { useState } from "react";
import { useOrganizations, useUserContext } from "@hooks";
import { CREATE_ORGANIZATION } from "../../../api";
import { requestOrg } from "../../../lib/orgRequest";
import { CREATE_ORG_BILLING_HINT } from "../../../lib/teamBilling";
import { ACCESS_HINT, canCreateOrg, createOrgBody, DEFAULT_ORG_ACCESS, ORG_ACCESS_OPTIONS } from "../../../lib/orgManage";
import type { OrgAccess } from "../../../types/workspace";
import styles from "./Team.module.scss";

interface Props {
  idPrefix: string;
  onCreated?: (orgID: string) => void;
  onCancel?: () => void;
}

const CreateOrganizationForm = ({ idPrefix, onCreated, onCancel }: Props) => {
  const { refreshUser } = useUserContext();
  const { refetch } = useOrganizations();
  const [name, setName] = useState("");
  const [access, setAccess] = useState<OrgAccess>(DEFAULT_ORG_ACCESS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    const body = createOrgBody(name, access);
    const result = await requestOrg<{ id?: string }>(CREATE_ORGANIZATION(body.name, body.access));
    if (!result.ok) {
      setError(result.message);
      setBusy(false);
      return;
    }
    await Promise.all([refetch(), refreshUser()]);
    setBusy(false);
    setName("");
    onCreated?.(result.data?.id ?? "");
  };

  return (
    <form
      className={styles.panel}
      aria-label="New Organization"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <h4>New Organization</h4>
      <div className={styles.formField}>
        <label htmlFor={`${idPrefix}-name`}>Name</label>
        <input
          id={`${idPrefix}-name`}
          value={name}
          placeholder="e.g., “Acme Inc.”"
          maxLength={255}
          autoComplete="organization"
          disabled={busy}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <div className={styles.formField}>
        <label htmlFor={`${idPrefix}-access`}>Access</label>
        <select id={`${idPrefix}-access`} value={access} disabled={busy} onChange={(event) => setAccess(event.target.value as OrgAccess)}>
          {ORG_ACCESS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <span className={styles.hint}>{ACCESS_HINT}</span>
      </div>
      <p className={styles.hint}>{CREATE_ORG_BILLING_HINT}</p>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div className={styles.formActions}>
        <button type="submit" className={styles.primaryButton} disabled={busy || !canCreateOrg(name)}>
          {busy ? "Creating…" : "Create"}
        </button>
        {onCancel && (
          <button type="button" className={styles.ghostButton} disabled={busy} onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
};

export default CreateOrganizationForm;
