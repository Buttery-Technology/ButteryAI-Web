import { useSearchParams } from "react-router-dom";
import { useOrgAccess, useUserContext } from "@hooks";
import { GOVERNANCE_TAB_LABELS, governanceTabs, type GovernanceTabID } from "../../../lib/dashboardAccess";
import styles from "../Team/Team.module.scss";
import ApprovalsTab from "./ApprovalsTab";
import ErrorLookupTab from "./ErrorLookupTab";
import ReviewsTab from "./ReviewsTab";

const Governance = () => {
  const { user } = useUserContext();
  const [params, setParams] = useSearchParams();
  const access = useOrgAccess(user?.primaryOrganizationID);

  const tabs = governanceTabs({
    permissions: user?.orgPermissions,
    role: user?.orgRole ?? (access.role || (user?.primaryOrganizationID ? "pending" : undefined)),
    hasPrimaryOrg: !!user?.primaryOrganizationID,
    isPersonalOrg: access.access ? access.access.isPersonal : undefined,
  });
  const requested = params.get("tab");
  const tab: GovernanceTabID | undefined = tabs.find((id) => id === requested) ?? tabs[0];

  const select = (id: GovernanceTabID) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set("tab", id);
        return next;
      },
      { replace: true },
    );
  };

  return (
    <section className={styles.root}>
      <header className={styles.header}>
        <h2>Approvals</h2>
      </header>

      {!tab ? (
        <p className={styles.emptyState}>You don't have access to approvals in this workspace.</p>
      ) : (
        <>
          <div role="tablist" aria-label="Approval sections" className={styles.tabs}>
            {tabs.map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`governance-tab-${id}`}
                aria-selected={tab === id}
                aria-controls="governance-panel"
                className={tab === id ? styles.tabActive : styles.tab}
                onClick={() => select(id)}
              >
                {GOVERNANCE_TAB_LABELS[id]}
              </button>
            ))}
          </div>
          <div role="tabpanel" id="governance-panel" aria-labelledby={`governance-tab-${tab}`} key={tab}>
            {tab === "approvals" && <ApprovalsTab orgID={user?.primaryOrganizationID} userID={user?.id} />}
            {tab === "reviews" && <ReviewsTab />}
            {tab === "errors" && <ErrorLookupTab />}
          </div>
        </>
      )}
    </section>
  );
};

export default Governance;
