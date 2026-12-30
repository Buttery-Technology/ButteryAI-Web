import { useUserContext } from "@hooks";
import { useEffect, useState } from "react";
import { GET_CLOUD, GET_MY_SUBSCRIPTION } from "../../../api";
import { useOrgQuery } from "../../../hooks/useOrgQuery";
import { useUsageSummary } from "../../../hooks/useUsageSummary";
import {
  canDeploy,
  cloudErrorMessage,
  keyAccess,
  listingFailure,
  nodeCountLabel,
  sameID,
  statusLabel,
  type CloudDeployment,
  type CloudListing,
} from "../../../lib/cloud";
import { requestOrg } from "../../../lib/orgRequest";
import type { MySubscription } from "../../../types/billing";
import team from "../Team/Team.module.scss";
import CloudDetail from "./CloudDetail";
import DeployForm from "./DeployForm";
import styles from "./Cloud.module.scss";

interface Props {
  clusterID?: string;
}

const Cloud = ({ clusterID }: Props) => {
  const { user } = useUserContext();
  const listing = useOrgQuery<CloudListing>(clusterID ? `cloud:${clusterID}` : null, () => requestOrg<CloudListing>(GET_CLOUD(clusterID ?? "")));
  const subscription = useOrgQuery<MySubscription>(user?.id ?? null, () => requestOrg<MySubscription>(GET_MY_SUBSCRIPTION()));
  const { summary } = useUsageSummary();
  const [selectedID, setSelectedID] = useState<string | null>(null);
  const [deploying, setDeploying] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [kept, setKept] = useState<{ clusterID: string; data: CloudListing } | null>(null);
  const [detailBusy, setDetailBusy] = useState(false);

  const permissions = user?.orgPermissions;
  const entitlements = subscription.result?.ok ? subscription.result.data?.entitlements : undefined;
  const creditsEnforced = summary?.credits?.enforced === true;
  const fresh = listing.result?.ok ? (listing.result.data ?? null) : null;
  const failure = listingFailure(listing.result);

  useEffect(() => {
    if (clusterID && fresh) setKept({ clusterID, data: fresh });
  }, [clusterID, fresh]);

  const data = fresh ?? (kept && kept.clusterID === clusterID ? kept.data : null);

  const refresh = async () => {
    setRefreshing(true);
    await listing.refetch();
    setRefreshing(false);
  };

  const header = (
    <header className={team.header}>
      <h2>Buttery Cloud</h2>
      {clusterID && (
        <div className={team.headerActions}>
          <button type="button" className={team.smallButton} disabled={refreshing || listing.isLoading} onClick={() => void refresh()}>
            Refresh
          </button>
          {data && canDeploy(data, entitlements, permissions) && !deploying && (
            <button type="button" className={team.primaryButton} disabled={detailBusy} onClick={() => setDeploying(true)}>
              Deploy…
            </button>
          )}
        </div>
      )}
    </header>
  );

  if (!clusterID) {
    return (
      <section className={team.root}>
        {header}
        <div className={team.emptyState}>
          <h3>No deployments available</h3>
          <p>Check your model availability and synced workspace, then refresh.</p>
        </div>
      </section>
    );
  }

  if (listing.isLoading) {
    return (
      <section className={team.root}>
        {header}
        <p role="status" className={team.hint}>
          Loading models and deployments…
        </p>
      </section>
    );
  }

  if (!data) {
    return (
      <section className={team.root}>
        {header}
        <div className={team.emptyState}>
          <h3>Couldn’t load Buttery Cloud</h3>
          <p role="alert">{cloudErrorMessage(failure ?? "bad-response")}</p>
          <button type="button" className={team.smallButton} onClick={() => void refresh()}>
            Try again
          </button>
        </div>
      </section>
    );
  }

  const deployments = data.deployments;
  const selected = deployments.find((d) => sameID(d.id, selectedID)) ?? deployments[0] ?? null;
  const allowDeploy = canDeploy(data, entitlements, permissions);

  const onDeployed = async (deployment: CloudDeployment) => {
    setDeploying(false);
    setSelectedID(deployment.id);
    await listing.refetch();
  };

  return (
    <section className={team.root}>
      {header}
      <p className={team.intro}>Run text inference here or give your product a key for one deployment.</p>
      {failure && (
        <p role="alert" className={team.error}>
          {cloudErrorMessage(failure)}
        </p>
      )}
      {deploying && (
        <DeployForm clusterID={clusterID} models={data.models} existing={deployments} onCancel={() => setDeploying(false)} onDeployed={(d) => void onDeployed(d)} />
      )}
      {deployments.length === 0 ? (
        !deploying && (
          <div className={team.emptyState}>
            {allowDeploy ? (
              <>
                <h3>Deploy a node or cluster</h3>
                <p>Run text inference here or give your product a key for one deployment.</p>
              </>
            ) : (
              <>
                <h3>No deployments available</h3>
                <p>Check your model availability and synced workspace, then refresh.</p>
              </>
            )}
          </div>
        )
      ) : (
        <div className={styles.layout}>
          <ul className={styles.list} aria-label="Deployments">
            {deployments.map((deployment) => (
              <li key={deployment.id}>
                <button
                  type="button"
                  className={deployment.id === selected?.id ? styles.listItemActive : styles.listItem}
                  aria-current={deployment.id === selected?.id ? "true" : undefined}
                  disabled={detailBusy && deployment.id !== selected?.id}
                  onClick={() => setSelectedID(deployment.id)}
                >
                  <span className={styles.listName}>{deployment.name}</span>
                  <span className={styles.listSub}>
                    {nodeCountLabel(deployment)} · {statusLabel(deployment.status)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {selected && (
            <CloudDetail
              key={selected.id}
              deployment={selected}
              permissions={permissions}
              keyAccess={keyAccess(entitlements, permissions)}
              creditsEnforced={creditsEnforced}
              onBusy={setDetailBusy}
              onChanged={() => void listing.refetch()}
              onStopped={() => {
                setSelectedID(null);
                void listing.refetch();
              }}
            />
          )}
        </div>
      )}
    </section>
  );
};

export default Cloud;
