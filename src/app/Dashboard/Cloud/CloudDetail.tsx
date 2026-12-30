import { useEffect, useState } from "react";
import { STOP_CLOUD_DEPLOYMENT } from "../../../api";
import {
  canChat,
  chainPath,
  cloudErrorMessage,
  consultTargets,
  needsChainUpgrade,
  nodeCountLabel,
  nodeName,
  providerLabel,
  statusLabel,
  type CloudDeployment,
  type CloudTarget,
  type KeyAccess,
} from "../../../lib/cloud";
import { requestOrg } from "../../../lib/orgRequest";
import team from "../Team/Team.module.scss";
import CloudChat from "./CloudChat";
import CloudConfirm from "./CloudConfirm";
import CloudKey from "./CloudKey";
import styles from "./Cloud.module.scss";

const STOP_WARNING = "This removes the cloud deployment and its key. The original nodes will remain in your library.";

interface Props {
  deployment: CloudDeployment;
  permissions: readonly string[] | undefined;
  keyAccess: KeyAccess;
  creditsEnforced: boolean;
  onBusy: (busy: boolean) => void;
  onChanged: () => void;
  onStopped: () => void;
}

const targetValue = (target: CloudTarget | null) => (target ? `${target.kind}:${target.id}` : "");

function parseTarget(value: string): CloudTarget | null {
  const split = value.indexOf(":");
  const kind = value.slice(0, split);
  const id = value.slice(split + 1);
  if (split < 0 || !id) return null;
  if (kind === "node") return { kind: "node", id };
  if (kind === "workflow") return { kind: "workflow", id };
  return null;
}

const CloudDetail = ({ deployment, permissions, keyAccess, creditsEnforced, onBusy, onChanged, onStopped }: Props) => {
  const first = deployment.nodes[0];
  const [target, setTarget] = useState<CloudTarget | null>(first ? { kind: "node", id: first.id } : null);
  const [consult, setConsult] = useState<string | null>(null);
  const [showAPI, setShowAPI] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [issue, setIssue] = useState<string | null>(null);

  const ready = canChat(deployment, target, permissions);
  const member = target?.kind === "node" ? target.id : null;
  const helpers = member ? consultTargets(deployment, member) : [];
  const chain = member ? chainPath(deployment, member, consult) : [];
  const workflow = target?.kind === "workflow" ? deployment.workflows?.find((w) => w.id === target.id) : undefined;
  const locked = busy || stopping;

  useEffect(() => {
    onBusy(locked);
    return () => onBusy(false);
  }, [locked, onBusy]);

  const stop = async () => {
    setIssue(null);
    setStopping(true);
    const result = await requestOrg<{ stopped?: boolean }>(STOP_CLOUD_DEPLOYMENT(deployment.clusterID, deployment.id));
    setStopping(false);
    if (!result.ok) {
      setIssue(cloudErrorMessage(result.kind === "network" ? "network" : result.status));
      return;
    }
    onStopped();
  };

  return (
    <div className={team.panel}>
      <div className={styles.detailHead}>
        <h3>{deployment.name}</h3>
        <span className={deployment.status === "ready" ? styles.statusReady : styles.statusOther}>{statusLabel(deployment.status)}</span>
        <div className={team.headerActions}>
          <button
            type="button"
            className={team.smallButton}
            disabled={locked}
            onClick={() => {
              setShowAPI((value) => !value);
              setIssue(null);
            }}
          >
            {showAPI ? "Chat" : "API Access"}
          </button>
        </div>
      </div>
      <p className={team.rowSub}>
        {nodeCountLabel(deployment)} ·{" "}
        {deployment.nodes.map((node) => `${node.name} · ${node.model} · ${providerLabel(node.provider)}`).join(", ")}
      </p>
      {!ready && <p className={team.warning}>Unavailable. Check model availability and synced resources, then refresh.</p>}

      <div className={team.formRow}>
        <div className={team.formField}>
          <label htmlFor="cloudTarget">Send to</label>
          <select
            id="cloudTarget"
            value={targetValue(target)}
            disabled={locked}
            onChange={(event) => {
              setTarget(parseTarget(event.target.value));
              setConsult(null);
            }}
          >
            {deployment.nodes.map((node) => (
              <option key={node.id} value={`node:${node.id}`}>
                {node.name} · {node.model}
              </option>
            ))}
            {(deployment.workflows ?? []).map((item) => (
              <option key={item.id} value={`workflow:${item.id}`}>
                Workflow · {item.name}
              </option>
            ))}
          </select>
        </div>
        {helpers.length > 0 && (
          <div className={team.formField}>
            <label htmlFor="cloudConsult">Consult</label>
            <select id="cloudConsult" value={consult ?? ""} disabled={locked} onChange={(event) => setConsult(event.target.value || null)}>
              <option value="">Use default routing</option>
              {helpers.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      {member && chain.length > 0 && (
        <>
          <p className={team.hint}>{[member, ...chain.map((link) => link.to)].map((id) => nodeName(deployment, id)).join(" → ")}</p>
          {chain
            .filter((link) => link.trigger === "contains")
            .map((link, index) => (
              <p key={`${link.from}-${link.to}-${index}`} className={team.hint}>
                {nodeName(deployment, link.to)} runs if the answer from {nodeName(deployment, link.from)} contains “{link.phrase ?? ""}”.
              </p>
            ))}
          {needsChainUpgrade(deployment) && <p className={team.hint}>Republish this cluster to follow more than one connection.</p>}
        </>
      )}
      {workflow && <p className={team.hint}>{workflow.nodeIDs.map((id) => nodeName(deployment, id)).join(" → ")}</p>}

      {showAPI && (
        <CloudKey
          deployment={deployment}
          target={target}
          consult={consult}
          access={keyAccess}
          creditsEnforced={creditsEnforced}
          disabled={stopping}
          onBusy={setBusy}
          onChanged={onChanged}
        />
      )}
      <div hidden={showAPI}>
        <CloudChat deployment={deployment} target={target} consult={consult} ready={ready && !stopping} creditsEnforced={creditsEnforced} onBusy={setBusy} />
      </div>

      <hr className={styles.rule} />
      <CloudConfirm label="Stop Deployment…" action="Stop Deployment" message={STOP_WARNING} danger disabled={locked} onConfirm={stop} />
      {stopping && (
        <p role="status" className={team.hint}>
          Stopping…
        </p>
      )}
      {issue && (
        <p role="alert" className={team.errorInline}>
          {issue}
        </p>
      )}
    </div>
  );
};

export default CloudDetail;
