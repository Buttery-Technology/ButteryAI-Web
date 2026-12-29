import { useState } from "react";
import { Link } from "react-router-dom";
import { ORGS_HELP } from "../../../lib/orgManage";
import CreateOrganizationForm from "../Team/CreateOrganizationForm";
import team from "../Team/Team.module.scss";
import AccountProfile from "./AccountProfile";
import DeleteAccount from "./DeleteAccount";
import ProviderAccounts from "./ProviderAccounts";
import settings from "./Settings.module.scss";
import styles from "./Account.module.scss";

const AccountSection = () => {
  const [creating, setCreating] = useState(false);
  const [createdID, setCreatedID] = useState<string | null>(null);

  return (
    <div className={`${settings.section} ${styles.account}`}>
      <div className={settings.sectionHeader}>
        <strong>Account</strong>
      </div>
      <nav className={styles.links} aria-label="Account pages">
        <Link className={styles.link} to="/dashboard/billing">
          Plans & Billing
        </Link>
        <Link className={styles.link} to="/dashboard/workspace">
          Workspace
        </Link>
        <Link className={styles.link} to="/dashboard/api-keys">
          API Keys
        </Link>
      </nav>

      <AccountProfile />
      <ProviderAccounts reloadKey={0} />

      <div className={team.panel}>
        <h4>Organizations</h4>
        <p className={team.intro}>{ORGS_HELP}</p>
        {createdID !== null && (
          <p role="status" className={team.success}>
            Organization created.{" "}
            <Link className={team.helpLink} to={createdID ? `/dashboard/team?org=${encodeURIComponent(createdID)}&tab=organizations` : "/dashboard/team"}>
              Manage it on the Team page
            </Link>
          </p>
        )}
        {creating ? (
          <CreateOrganizationForm
            idPrefix="settings-create-org"
            onCancel={() => setCreating(false)}
            onCreated={(orgID) => {
              setCreating(false);
              setCreatedID(orgID);
            }}
          />
        ) : (
          <div className={team.formActions}>
            <button type="button" className={team.smallButton} onClick={() => setCreating(true)}>
              Create organization
            </button>
          </div>
        )}
      </div>

      <DeleteAccount />
    </div>
  );
};

export default AccountSection;
