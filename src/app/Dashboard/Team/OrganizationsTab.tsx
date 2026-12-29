import { useState } from "react";
import { useOrganizations } from "@hooks";
import { accessLabel, memberCountLabel, ORGS_HELP } from "../../../lib/orgManage";
import type { OrganizationSummary } from "../../../types/org";
import CreateOrganizationForm from "./CreateOrganizationForm";
import OrganizationOverview from "./OrganizationOverview";
import type { Notice, TeamContext } from "./types";
import styles from "./Team.module.scss";

interface Props {
  ctx: TeamContext;
  orgs: OrganizationSummary[];
  onSelect: (orgID: string) => void;
  onRoleChanged: () => void;
}

const OrganizationsTab = ({ ctx, orgs, onSelect, onRoleChanged }: Props) => {
  const { refetch } = useOrganizations();
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const selected = orgs.find((org) => org.id === ctx.orgID);

  const refresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  return (
    <section aria-labelledby="organizations-heading">
      <div className={styles.sectionHead}>
        <div>
          <h3 id="organizations-heading">Your organizations</h3>
          <p className={styles.intro}>{ORGS_HELP}</p>
        </div>
        <div className={styles.formActions}>
          <button type="button" className={styles.ghostButton} disabled={refreshing} onClick={() => void refresh()}>
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
          <button type="button" className={styles.smallButton} aria-expanded={creating} onClick={() => setCreating((open) => !open)}>
            Create organization
          </button>
        </div>
      </div>

      {notice && (
        <p role="status" className={notice.tone === "ok" ? styles.success : styles.error}>
          {notice.text}
        </p>
      )}

      {creating && (
        <CreateOrganizationForm
          idPrefix="team-create-org"
          onCancel={() => setCreating(false)}
          onCreated={(orgID) => {
            setCreating(false);
            setNotice({ tone: "ok", text: "Organization created." });
            if (orgID) onSelect(orgID);
          }}
        />
      )}

      <ul className={styles.rows}>
        {orgs.map((org) => (
          <li key={org.id} className={styles.row}>
            <div className={styles.rowMain}>
              <p className={styles.rowTitle}>{org.name}</p>
              <p className={styles.rowSub}>
                {[accessLabel(org.access), memberCountLabel(org.memberCount)].filter(Boolean).join(" · ")}
              </p>
            </div>
            <div className={styles.rowActions}>
              {org.id === ctx.orgID ? (
                <span className={styles.chip}>Selected</span>
              ) : (
                <button type="button" className={styles.smallButton} aria-label={`Manage ${org.name}`} onClick={() => onSelect(org.id)}>
                  Manage
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {selected && <OrganizationOverview key={selected.id} org={selected} ctx={ctx} onNotice={setNotice} onRoleChanged={onRoleChanged} />}
    </section>
  );
};

export default OrganizationsTab;
