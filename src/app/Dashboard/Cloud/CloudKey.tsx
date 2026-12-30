import { useEffect, useRef, useState } from "react";
import { ISSUE_CLOUD_KEY, REVOKE_CLOUD_KEY, cloudQueryURL } from "../../../api";
import { apiSample, cloudErrorMessage, queryBody, type CloudDeployment, type CloudTarget, type KeyAccess } from "../../../lib/cloud";
import { requestOrg } from "../../../lib/orgRequest";
import team from "../Team/Team.module.scss";
import CloudConfirm from "./CloudConfirm";
import styles from "./Cloud.module.scss";

const createWarning = (creditsEnforced: boolean) =>
  `The key can use this deployment’s nodes and included knowledge. ${creditsEnforced ? "Product calls use credits." : "Product calls consume plan tokens."} This replaces any existing key, including one created on another device.`;
const ROTATE_WARNING = "The existing key will immediately stop working. Update your product with the new key.";
const REVOKE_WARNING = "Products using this key will lose access immediately.";

interface Props {
  deployment: CloudDeployment;
  target: CloudTarget | null;
  consult: string | null;
  access: KeyAccess;
  creditsEnforced: boolean;
  disabled: boolean;
  onBusy: (busy: boolean) => void;
  onChanged: () => void;
}

const CloudKey = ({ deployment, target, consult, access, creditsEnforced, disabled, onBusy, onChanged }: Props) => {
  const [key, setKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const endpoint = new URL(cloudQueryURL(deployment.clusterID, deployment.id), window.location.origin).toString();
  const sample = apiSample(target ? queryBody("Hello", target, consult) : { query: "Hello" });

  const run = async (action: "issue" | "revoke") => {
    setKey(null);
    setIssue(null);
    setBusy(true);
    onBusy(true);
    const result =
      action === "issue"
        ? await requestOrg<{ rawKey?: unknown }>(ISSUE_CLOUD_KEY(deployment.clusterID, deployment.id))
        : await requestOrg<{ revoked?: unknown }>(REVOKE_CLOUD_KEY(deployment.clusterID, deployment.id));
    if (!mounted.current) return;
    setBusy(false);
    onBusy(false);
    if (!result.ok) {
      setIssue(cloudErrorMessage(result.kind === "network" ? "network" : result.status));
    } else if (action === "issue") {
      const raw = (result.data as { rawKey?: unknown } | undefined)?.rawKey;
      if (typeof raw === "string" && raw) setKey(raw);
      else setIssue(cloudErrorMessage("bad-response"));
    }
    onChanged();
  };

  const copy = async () => {
    if (!key) return;
    try {
      await navigator.clipboard.writeText(key);
      if (mounted.current) setCopied(true);
    } catch {
      if (mounted.current) setIssue("Couldn’t copy the key. Select it and copy it yourself.");
    }
  };

  const canIssue = access === "allowed" && deployment.status === "ready";
  const blocked = disabled || busy;

  return (
    <div>
      <p className={styles.caption}>POST</p>
      <p className={styles.endpoint}>{endpoint}</p>
      <p className={team.hint}>Send JSON from your backend. Keep the key in a secret store and send it in the Authorization header.</p>
      <pre className={styles.code}>{sample}</pre>
      <hr className={styles.rule} />
      {deployment.hasProductKey || access !== "plan" ? (
        <>
          <div className={team.rowActions}>
            {deployment.hasProductKey ? (
              <CloudConfirm label="Rotate Key…" action="Rotate API Key" message={ROTATE_WARNING} disabled={blocked || !canIssue} onConfirm={() => run("issue")} />
            ) : (
              <CloudConfirm label="Create Key…" action="Create API Key" message={createWarning(creditsEnforced)} disabled={blocked || !canIssue} onConfirm={() => run("issue")} />
            )}
            {deployment.hasProductKey && (
              <CloudConfirm label="Revoke Key…" action="Revoke API Key" message={REVOKE_WARNING} danger disabled={blocked} onConfirm={() => run("revoke")} />
            )}
          </div>
          {busy && (
            <p role="status" className={team.hint}>
              Working…
            </p>
          )}
          {access === "permission" && !deployment.hasProductKey && (
            <p className={team.hint}>Your role needs node create, chat and node interaction access to issue a product key.</p>
          )}
          {key && (
            <div className={styles.keyBanner} role="status">
              <p>Key created. Copy it now. It can’t be retrieved again.</p>
              <code>{key}</code>
              <div className={team.formActions}>
                <button type="button" className={team.primaryButton} onClick={() => void copy()}>
                  {copied ? "Copied" : "Copy Key"}
                </button>
                <button type="button" className={team.ghostButton} onClick={() => setKey(null)}>
                  Dismiss
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <p className={team.hint}>Your plan needs API access to issue a product key.</p>
      )}
      {issue && (
        <p role="alert" className={team.errorInline}>
          {issue}
        </p>
      )}
    </div>
  );
};

export default CloudKey;
