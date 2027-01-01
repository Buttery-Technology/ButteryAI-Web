import { FormEvent, useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAPIKeys, useUserContext } from "@hooks";
import { SummaryCards, UpgradeNote } from "@common";
import { BUTTERY_API_URL, DELETE_NODE } from "../../../api";
import { useNodeKnowledge } from "../../../hooks/useNodeKnowledge";
import { usePlanGate } from "../../../hooks/usePlanGate";
import { orgCan } from "../../../lib/dashboardAccess";
import { DELETE_NODE_MESSAGE, deleteNodeError, deleteNodeTitle } from "../../../lib/nodeDelete";
import { visibleNodeActions } from "../../../lib/nodeActions";
import { nodeKnowledgeBody } from "../../../lib/nodeKnowledge";
import { requestOrg } from "../../../lib/orgRequest";
import type { NetworkInfo, APIKeyRole, SummaryCard, NodeAction, NodeResponse, NodeAIModel, NodeExtension } from "../../../types/api";
import ModelDetailSheet from "./ModelDetailSheet";
import ExtensionDetailSheet from "./ExtensionDetailSheet";
import KnowledgeWizard from "./KnowledgeWizard";
import Power from "@assets/icons/power.svg?react";
import Diagnostics from "@assets/icons/diagnostics.svg?react";
import Share from "@assets/icons/share.svg?react";
import styles from "./Settings.module.scss";

const actionIconMap: Record<string, React.FC<React.SVGProps<SVGSVGElement>>> = {
  power: Power,
  diagnostics: Diagnostics,
  share: Share,
};

const DATA_TYPE_LABELS: Record<string, string> = {
  document: "Document",
  image: "Image",
  audio: "Audio",
  video: "Video",
  file: "File",
  link: "Link",
};

interface Props {
  node?: NodeResponse | null;
  clusterConnectionInfo?: NetworkInfo;
  clusterID?: string;
  valueCards?: SummaryCard[];
  trustCards?: SummaryCard[];
  actions?: NodeAction[];
  aiModel?: NodeAIModel | null;
  nodeExtension?: NodeExtension | null;
  isLoadingDetail?: boolean;
  onRefetch?: () => void;
}

const EXPIRATION_OPTIONS = [
  { label: "30 days", value: 30 },
  { label: "90 days", value: 90 },
  { label: "1 year", value: 365 },
  { label: "Never", value: null },
] as const;

const Settings = ({ node, clusterConnectionInfo, clusterID, valueCards = [], trustCards = [], actions = [], aiModel, nodeExtension, isLoadingDetail, onRefetch }: Props) => {
  const navigate = useNavigate();
  const { keys, newKey, fetchKeys, createKey, clearNewKey } = useAPIKeys();
  const [pendingConfirm, setPendingConfirm] = useState<NodeAction | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [modelSheetOpen, setModelSheetOpen] = useState(false);
  const [extensionSheetOpen, setExtensionSheetOpen] = useState(false);

  // Action handlers
  const executeApiAction = useCallback(async (target: string) => {
    setActionLoading(true);
    setActionError(null);
    const result = await requestOrg(
      { url: BUTTERY_API_URL + target, options: { method: "POST", credentials: "include" } },
      { fallback: "That action didn't go through. Try again." },
    );
    setActionLoading(false);
    if (!result.ok) {
      setActionError(result.message);
      return false;
    }
    onRefetch?.();
    return true;
  }, [onRefetch]);

  const handleAction = useCallback((action: NodeAction) => {
    switch (action.actionType) {
      case "api":
        executeApiAction(action.actionTarget);
        break;
      case "navigate":
        navigate(action.actionTarget);
        break;
      case "external":
        window.open(action.actionTarget, "_blank");
        break;
      case "confirm":
        setActionError(null);
        setPendingConfirm(action);
        break;
    }
  }, [navigate, executeApiAction]);

  const handleConfirm = useCallback(async () => {
    if (!pendingConfirm) return;
    if (await executeApiAction(pendingConfirm.actionTarget)) setPendingConfirm(null);
  }, [pendingConfirm, executeApiAction]);

  const dismissConfirm = useCallback(() => {
    setActionError(null);
    setPendingConfirm(null);
  }, []);

  const { user } = useUserContext();
  const canDelete = orgCan(user?.orgPermissions, "node.delete");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const nodeName = node?.name ?? "this node";

  const closeDelete = useCallback(() => {
    if (isDeleting) return;
    setDeleteError(null);
    setDeleteOpen(false);
  }, [isDeleting]);

  const handleDelete = useCallback(async () => {
    if (!node?.id || isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    const result = await requestOrg(DELETE_NODE(node.id), { fallback: "Try again." });
    setIsDeleting(false);
    if (!result.ok) {
      setDeleteError(deleteNodeError(node.name, result.message));
      return;
    }
    setDeleteOpen(false);
    navigate("/dashboard");
  }, [node, isDeleting, navigate]);

  // Connection / API keys
  const [showKeyForm, setShowKeyForm] = useState(false);
  const [keyName, setKeyName] = useState("");
  const [keyExpiration, setKeyExpiration] = useState<number | null>(90);
  const [keyCopied, setKeyCopied] = useState(false);

  useEffect(() => {
    if (clusterID) fetchKeys(clusterID);
  }, [clusterID]);

  const endpoint = clusterConnectionInfo
    ? `${clusterConnectionInfo.ipAddress}:${clusterConnectionInfo.port}`
    : null;

  const handleGenerateKey = async (e: FormEvent) => {
    e.preventDefault();
    if (!keyName.trim() || !clusterID) return;
    const result = await createKey(keyName.trim(), clusterID, "basic" as APIKeyRole, keyExpiration);
    if (result) {
      setKeyName("");
      setKeyExpiration(90);
      setShowKeyForm(false);
    }
  };

  const handleCopyKey = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setKeyCopied(true);
    setTimeout(() => setKeyCopied(false), 2000);
  };

  const activeKey = keys.length > 0 ? keys[0] : null;


  // Knowledge
  const nodeId = node?.id;
  const { items: knowledge, isLoading: knowledgeLoading, error: knowledgeError, planBlocked, fetchKnowledge, addKnowledge, removeKnowledge } = useNodeKnowledge(nodeId);
  const planAccess = usePlanGate("knowledge.create");
  const knowledgeGate = planBlocked ? "upgrade" : planAccess;

  const [showKnowledgeWizard, setShowKnowledgeWizard] = useState(false);

  useEffect(() => {
    if (nodeId) fetchKnowledge();
  }, [nodeId, fetchKnowledge]);

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        const base64 = result.split(",")[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const shownActions = visibleNodeActions(actions);

  const handleKnowledgeSubmit = useCallback(async (
    files: { file: File; name: string; description: string; dataType: string }[],
  ): Promise<boolean> => {
    for (const entry of files) {
      const base64 = await fileToBase64(entry.file);
      if (!(await addKnowledge(nodeKnowledgeBody(entry, base64)))) return false;
    }
    return true;
  }, [addKnowledge]);

  return (
    <section className={styles.root}>
      {/* AI Model section */}
      <div className={styles.section}>
        <strong>AI Model</strong>
        <p>The AI model and extension this node uses for inference.</p>
        <div className={styles.modelGrid}>
          {aiModel ? (
            <div className={styles.modelCard} onClick={() => setModelSheetOpen(true)}>
              <h2>{aiModel.owner}</h2>
              <h3>{aiModel.name}</h3>
              <p>{aiModel.functionMode === "remote" ? "Remote" : "Local"}</p>
            </div>
          ) : isLoadingDetail ? (
            <div className={styles.modelCard}>
              <h2>Loading...</h2>
            </div>
          ) : (
            <div className={styles.emptyState}>
              <span>No model configured</span>
              <p>Set up an AI model extension to get started.</p>
            </div>
          )}
          {nodeExtension ? (
            <div className={styles.modelCard} onClick={() => setExtensionSheetOpen(true)}>
              <h2>Extension</h2>
              <h3>{nodeExtension.name}</h3>
              <p>{nodeExtension.description}</p>
            </div>
          ) : !isLoadingDetail && !aiModel && null}
        </div>
      </div>

      {/* Knowledge section */}
      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <div>
            <strong>Knowledge engine</strong>
            <p>Manage this node's knowledge base and see how it delivers value.</p>
          </div>
          {knowledgeGate === "allowed" && (
            <button
              className={styles.plusButton}
              type="button"
              aria-label="Add knowledge"
              onClick={() => setShowKnowledgeWizard(true)}
            />
          )}
        </div>

        {knowledgeGate === "upgrade" && (
          <UpgradeNote>
            Adding knowledge on the web is part of Pro and up. On Free, add it in the Mac app, where it’s stored on your Mac.
          </UpgradeNote>
        )}

        {valueCards.length > 0 && <SummaryCards cards={valueCards} isLoading={isLoadingDetail} />}

        {knowledgeError && <p className={styles.error}>{knowledgeError}</p>}

        {knowledgeLoading ? (
          <p className={styles.muted}>Loading knowledge...</p>
        ) : knowledge.length > 0 ? (
          <ul className={styles.knowledgeList}>
            {knowledge.map((item) => (
              <li key={item.knowledgeID} className={styles.knowledgeItem}>
                <div className={styles.knowledgeInfo}>
                  <span className={styles.knowledgeName}>{item.name}</span>
                  <span className={styles.knowledgeMeta}>
                    {DATA_TYPE_LABELS[item.underlyingDataType] ?? item.underlyingDataType}
                    {item.categories.length > 0 && ` · ${item.categories.join(", ")}`}
                  </span>
                </div>
                <button
                  className={styles.removeButton}
                  onClick={() => removeKnowledge(item.knowledgeID)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {/* Connection section */}
      {(endpoint || clusterID) && (
        <div className={styles.section}>
          <strong>Connection</strong>
          <p>Connect to this node using the endpoint and API key below.</p>

          {endpoint && (
            <div className={styles.connectionRow}>
              <span className={styles.connectionLabel}>Endpoint</span>
              <code className={styles.connectionValue}>{endpoint}</code>
            </div>
          )}

          {newKey ? (
            <div className={styles.newKeyDisplay}>
              <p className={styles.keyWarning}>Copy this key now. It will not be shown again.</p>
              <div className={styles.keyRow}>
                <code className={styles.keyCode}>{newKey.rawKey}</code>
                <button className={styles.copyButton} onClick={() => handleCopyKey(newKey.rawKey)}>
                  {keyCopied ? "Copied" : "Copy"}
                </button>
              </div>
              <button className={styles.dismissKeyButton} onClick={clearNewKey}>Dismiss</button>
            </div>
          ) : activeKey ? (
            <div className={styles.connectionRow}>
              <span className={styles.connectionLabel}>API Key</span>
              <code className={styles.connectionValue}>{activeKey.keyPrefix}•••••••••</code>
            </div>
          ) : showKeyForm ? (
            <form className={styles.keyForm} onSubmit={handleGenerateKey}>
              <input
                type="text"
                placeholder="Key name (e.g. CI Pipeline)"
                value={keyName}
                onChange={(e) => setKeyName(e.target.value)}
                required
                className={styles.keyInput}
              />
              <select
                value={keyExpiration === null ? "never" : String(keyExpiration)}
                onChange={(e) => setKeyExpiration(e.target.value === "never" ? null : Number(e.target.value))}
                className={styles.keySelect}
              >
                {EXPIRATION_OPTIONS.map((opt) => (
                  <option key={opt.label} value={opt.value === null ? "never" : opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button type="submit" className={styles.generateButton} disabled={!keyName.trim()}>Generate</button>
              <button type="button" className={styles.cancelButton} onClick={() => setShowKeyForm(false)}>Cancel</button>
            </form>
          ) : (
            <div className={styles.connectionRow}>
              <span className={styles.connectionLabel}>API Key</span>
              <button className={styles.generateApiKeyButton} onClick={() => setShowKeyForm(true)}>
                Generate API Key
              </button>
            </div>
          )}
        </div>
      )}

      {/* Trust engine */}
      {trustCards.length > 0 && (
        <div className={styles.section}>
          <strong>Trust engine</strong>
          <p>Trust, accuracy, and security metrics for this node.</p>
          <SummaryCards cards={trustCards} isLoading={isLoadingDetail} />
        </div>
      )}

      {/* Actions section */}
      {shownActions.length > 0 && (
        <div className={styles.section}>
          <strong>Actions</strong>
          <p>Manage and control this node.</p>
          <div className={styles.actions}>
            {shownActions.map((action) => {
              const Icon = actionIconMap[action.icon];
              return (
                <button
                  key={action.id}
                  className={`${styles.actionButton} ${action.isDestructive ? styles.destructive : ""}`}
                  onClick={() => handleAction(action)}
                  disabled={actionLoading}
                >
                  {Icon && <Icon />}
                  <span>{action.label}</span>
                </button>
              );
            })}
          </div>
          {actionError && !pendingConfirm && <p className={styles.error} role="alert">{actionError}</p>}
        </div>
      )}

      {canDelete && node?.id && (
        <div className={styles.section}>
          <strong>Delete node</strong>
          <p>Remove this node from its cluster.</p>
          <div className={styles.actions}>
            <button
              type="button"
              className={`${styles.actionButton} ${styles.destructive}`}
              onClick={() => {
                setDeleteError(null);
                setDeleteOpen(true);
              }}
            >
              <span>Delete node…</span>
            </button>
          </div>
        </div>
      )}

      {deleteOpen && node?.id && (
        <div className={styles.overlay} onClick={closeDelete}>
          <div className={styles.dialog} role="alertdialog" aria-modal="true" aria-labelledby="delete-node-title" onClick={(e) => e.stopPropagation()}>
            <h2 id="delete-node-title">{deleteNodeTitle(nodeName)}</h2>
            <p>{DELETE_NODE_MESSAGE}</p>
            {deleteError && <p className={styles.error} role="alert">{deleteError}</p>}
            <div className={styles.dialogActions}>
              <button type="button" className={styles.cancelButton} onClick={closeDelete} disabled={isDeleting}>Cancel</button>
              <button type="button" className={`${styles.confirmButton} ${styles.destructive}`} onClick={() => void handleDelete()} disabled={isDeleting}>
                {isDeleting ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation dialog */}
      {pendingConfirm && (
        <div className={styles.overlay} onClick={dismissConfirm}>
          <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
            <h2>{pendingConfirm.label}</h2>
            <p>{pendingConfirm.confirmMessage}</p>
            {actionError && <p className={styles.error} role="alert">{actionError}</p>}
            <div className={styles.dialogActions}>
              <button className={styles.cancelButton} onClick={dismissConfirm}>Cancel</button>
              <button
                className={`${styles.confirmButton} ${pendingConfirm.isDestructive ? styles.destructive : ""}`}
                onClick={handleConfirm}
                disabled={actionLoading}
              >
                {actionLoading ? "Processing..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Model detail sheet */}
      {modelSheetOpen && aiModel && node?.id && (
        <ModelDetailSheet
          model={aiModel}
          nodeId={node.id}
          onClose={() => setModelSheetOpen(false)}
          onSaved={() => onRefetch?.()}
        />
      )}

      {/* Extension detail sheet */}
      {extensionSheetOpen && nodeExtension && node?.id && (
        <ExtensionDetailSheet
          extension={nodeExtension}
          nodeId={node.id}
          onClose={() => setExtensionSheetOpen(false)}
          onSaved={() => onRefetch?.()}
        />
      )}

      {/* Knowledge wizard */}
      {showKnowledgeWizard && knowledgeGate === "allowed" && (
        <KnowledgeWizard
          onClose={() => setShowKnowledgeWizard(false)}
          onSubmit={handleKnowledgeSubmit}
          errorDetail={knowledgeError}
        />
      )}
    </section>
  );
};

export default Settings;
