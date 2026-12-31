import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useUserContext } from "@hooks";
import { usePlanGate } from "../../../hooks/usePlanGate";
import { CREATE_NODE, GET_CLUSTER, GET_USER_EXTENSION_CONFIG, SAVE_USER_EXTENSION_CONFIG } from "../../../api";
import { orgCan } from "../../../lib/dashboardAccess";
import { providerKey, type CatalogModel } from "../../../lib/modelPicker";
import { createdNodeID, nodePath } from "../../../lib/nodeRoute";
import { requestOrg } from "../../../lib/orgRequest";
import KnowledgeLinkStep from "./KnowledgeLinkStep";
import ModelPicker from "./ModelPicker";
import styles from "./CreateNodePopup.module.scss";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  clusterID?: string;
}

type WizardStep = "compact" | "details" | "model" | "extension" | "knowledge";

interface ExtensionConfig {
  apiKey: string;
  organizationID: string;
  projectID: string;
  adminKey: string;
}

interface CreatedNode {
  id: string | null;
  name: string;
}

const EMPTY_CONFIG: ExtensionConfig = { apiKey: "", organizationID: "", projectID: "", adminKey: "" };

const CreateNodePopup = ({ isOpen, onClose, clusterID: workspaceID }: Props) => {
  const navigate = useNavigate();
  const { user } = useUserContext();
  const linkAccess = usePlanGate("knowledge.link");
  const canLinkKnowledge = orgCan(user?.orgPermissions, "knowledge.view") && linkAccess === "allowed";
  const [step, setStep] = useState<WizardStep>("compact");
  const [name, setName] = useState("");
  const [functionality, setFunctionality] = useState("");
  const [keywords, setKeywords] = useState<string[]>([]);
  const [keywordInput, setKeywordInput] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [creatingModelID, setCreatingModelID] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<CatalogModel | null>(null);
  const [createdNode, setCreatedNode] = useState<CreatedNode | null>(null);

  const [extensionConfig, setExtensionConfig] = useState<ExtensionConfig>(EMPTY_CONFIG);
  const [savedMasks, setSavedMasks] = useState<ExtensionConfig>(EMPTY_CONFIG);
  const [extensionProvider, setExtensionProvider] = useState("");
  const [extensionSaving, setExtensionSaving] = useState(false);

  const popupRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const extensionRequest = useRef(0);
  const createRequest = useRef(0);
  const finished = useRef(false);

  const finish = useCallback((nodeID: string | null) => {
    if (finished.current) return;
    finished.current = true;
    onClose();
    navigate(nodeID ? nodePath(nodeID) : "/dashboard");
  }, [onClose, navigate]);

  const dismiss = useCallback(() => {
    if (step === "knowledge") finish(createdNode?.id ?? null);
    else onClose();
  }, [step, createdNode, finish, onClose]);

  useEffect(() => {
    if (isOpen && step === "compact") {
      setTimeout(() => nameInputRef.current?.focus(), 100);
    }
  }, [isOpen, step]);

  useEffect(() => {
    setError(null);
  }, [step]);

  useEffect(() => {
    if (!isOpen) {
      finished.current = false;
      extensionRequest.current++;
      createRequest.current++;
      setIsCreating(false);
      setStep("compact");
      setName("");
      setFunctionality("");
      setKeywords([]);
      setKeywordInput("");
      setError(null);
      setSelectedModel(null);
      setCreatedNode(null);
      setCreatingModelID(null);
      setExtensionConfig(EMPTY_CONFIG);
      setSavedMasks(EMPTY_CONFIG);
      setExtensionProvider("");
    }
  }, [isOpen]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    if (isOpen) document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [isOpen, dismiss]);

  const handleKeywordKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const value = keywordInput.trim();
      if (value && !keywords.includes(value)) {
        setKeywords((prev) => [...prev, value]);
      }
      setKeywordInput("");
    } else if (e.key === "Backspace" && keywordInput === "" && keywords.length > 0) {
      setKeywords((prev) => prev.slice(0, -1));
    }
  };

  const removeKeyword = (kw: string) => {
    setKeywords((prev) => prev.filter((k) => k !== kw));
  };

  const createNode = async (model: CatalogModel | null, linkKnowledge: boolean) => {
    if (isCreating) return false;
    const request = createRequest.current;
    setError(null);
    setIsCreating(true);
    setCreatingModelID(model?.id ?? null);
    const stop = (message: string) => {
      setError(message);
      setIsCreating(false);
      setCreatingModelID(null);
      return false;
    };

    let clusterID = workspaceID;
    if (!clusterID) {
      const cluster = await requestOrg<{ clusterID?: string }>(GET_CLUSTER(), { fallback: "Could not load your Workspace." });
      if (request !== createRequest.current) return false;
      if (!cluster.ok) return stop(cluster.message);
      clusterID = cluster.data?.clusterID;
    }
    if (!clusterID) return stop("No Workspace found.");

    const nodeName = name.trim() || "Unnamed Node";
    const created = await requestOrg<unknown>(CREATE_NODE(nodeName, clusterID, undefined, model?.id), {
      fallback: "Failed to create node.",
    });
    if (request !== createRequest.current) return false;
    if (!created.ok) return stop(created.message);

    const nodeID = createdNodeID(created.data);
    setIsCreating(false);
    setCreatingModelID(null);
    if (linkKnowledge && canLinkKnowledge && nodeID) {
      setCreatedNode({ id: nodeID, name: nodeName });
      setStep("knowledge");
    } else {
      finish(nodeID);
    }
    return true;
  };

  const handleQuickSubmit = (e: FormEvent) => {
    e.preventDefault();
    void createNode(null, false);
  };

  const openExtensionForModel = async (model: CatalogModel) => {
    const provider = providerKey(model.provider);
    const request = ++extensionRequest.current;
    setSelectedModel(model);
    setExtensionProvider(provider);
    setExtensionConfig(EMPTY_CONFIG);
    setSavedMasks(EMPTY_CONFIG);
    setStep("extension");

    const result = await requestOrg<Partial<ExtensionConfig>>(GET_USER_EXTENSION_CONFIG(provider));
    if (request !== extensionRequest.current || !result.ok || !result.data) return;
    setSavedMasks({
      apiKey: result.data.apiKey || "",
      organizationID: result.data.organizationID || "",
      projectID: result.data.projectID || "",
      adminKey: result.data.adminKey || "",
    });
  };

  const handleExtensionSave = async () => {
    if (!selectedModel || extensionSaving || isCreating) return;
    setError(null);
    const typed = {
      apiKey: extensionConfig.apiKey.trim(),
      organizationID: extensionConfig.organizationID.trim(),
      projectID: extensionConfig.projectID.trim(),
      adminKey: extensionConfig.adminKey.trim(),
    };
    if (Object.values(typed).some(Boolean)) {
      setExtensionSaving(true);
      const result = await requestOrg(
        SAVE_USER_EXTENSION_CONFIG({
          provider: extensionProvider,
          mode: "user",
          apiKey: typed.apiKey || undefined,
          organizationID: typed.organizationID || undefined,
          projectID: typed.projectID || undefined,
          adminKey: typed.adminKey || undefined,
        }),
        { fallback: "Failed to save extension config." },
      );
      setExtensionSaving(false);
      if (!result.ok) {
        setError(result.message);
        return;
      }
    }
    await createNode(selectedModel, true);
  };

  const canFinishExtension = extensionConfig.apiKey.trim() !== "" || savedMasks.apiKey !== "";

  if (!isOpen) return null;

  const isExpanded = step !== "compact";

  return (
    <>
      <div className={styles.backdrop} onClick={dismiss} />
      <div
        ref={popupRef}
        className={`${styles.popup} ${isExpanded ? styles.expanded : styles.compact}`}
      >
        {step === "compact" && (
          <div className={styles.compactInner}>
            <div className={styles.compactHeader}>
              <button type="button" className={styles.closeBtn} aria-label="Close" onClick={dismiss}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <path d="M18 6L6 18M6 6l12 12" stroke="#272d31" strokeWidth="2.5" strokeLinecap="round" />
                </svg>
              </button>
              <h2 className={styles.compactTitle}>Create node</h2>
              <button type="button" className={styles.expandBtn} aria-label="Expand" onClick={() => setStep("details")}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" stroke="#272d31" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
            <form onSubmit={handleQuickSubmit} className={styles.compactForm}>
              <div className={styles.compactInputWrapper}>
                <input
                  ref={nameInputRef}
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="What do you want to name your node?"
                  className={styles.compactInput}
                />
                <button
                  type="submit"
                  className={`${styles.compactSubmit} ${name.trim() ? styles.active : ""}`}
                  disabled={isCreating}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M5 12h14M12 5l7 7-7 7" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
              {error && <p className={styles.error}>{error}</p>}
              <p className={styles.compactHint}>
                This is a quick setup. You will be able to complete the setup later.
              </p>
            </form>
          </div>
        )}

        {step === "details" && (
          <div className={styles.expandedInner}>
            <div className={styles.expandedHeader}>
              <button type="button" className={styles.closeBtn} aria-label="Close" onClick={dismiss}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                  <path d="M18 6L6 18M6 6l12 12" stroke="#637684" strokeWidth="2.5" strokeLinecap="round" />
                </svg>
              </button>
              <h1 className={styles.expandedTitle}>New AI Node</h1>
            </div>
            <div className={styles.expandedForm}>
              <div className={styles.fieldGroup}>
                <h3 className={styles.fieldLabel}>Give it a name</h3>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="My AI Node"
                  className={styles.expandedInput}
                />
              </div>
              <div className={styles.fieldGroup}>
                <h3 className={styles.fieldLabel}>Tell us the main functionality goal of the AI</h3>
                <input
                  type="text"
                  value={functionality}
                  onChange={(e) => setFunctionality(e.target.value)}
                  placeholder="Conversational AI that generates questions based on a topic..."
                  className={styles.expandedInput}
                />
              </div>
              <div className={styles.fieldGroup}>
                <h3 className={styles.fieldLabel}>Functionality Keywords</h3>
                <div className={styles.keywordsInputWrapper}>
                  {keywords.map((kw) => (
                    <span key={kw} className={styles.keyword} onClick={() => removeKeyword(kw)}>
                      {kw}
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" className={styles.keywordRemove}>
                        <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                      </svg>
                    </span>
                  ))}
                  <input
                    type="text"
                    value={keywordInput}
                    onChange={(e) => setKeywordInput(e.target.value)}
                    onKeyDown={handleKeywordKeyDown}
                    placeholder={keywords.length === 0 ? "Type a keyword and press Enter..." : ""}
                    className={styles.keywordInput}
                  />
                </div>
              </div>
              {error && <p className={styles.error}>{error}</p>}
              <div className={styles.expandedActions}>
                <button type="button" className={styles.skipBtn} onClick={() => void createNode(null, false)} disabled={isCreating}>
                  Skip &amp; Finish
                </button>
                <button type="button" className={styles.continueBtn} onClick={() => setStep("model")} disabled={isCreating}>
                  Continue Customizing
                </button>
              </div>
            </div>
          </div>
        )}


        {step === "model" && (
          <div className={styles.expandedInner}>
            <div className={styles.expandedHeader}>
              <button type="button" className={styles.backBtn} aria-label="Back" onClick={() => setStep("details")} disabled={isCreating}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                  <path d="M19 12H5M5 12l7-7M5 12l7 7" stroke="#637684" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <h1 className={styles.expandedTitle}>Choose a Model</h1>
            </div>
            <div className={styles.expandedForm}>
              {error && <p className={styles.error} role="alert">{error}</p>}
              <ModelPicker
                selectedID={selectedModel?.id}
                busyID={creatingModelID}
                disabled={isCreating}
                onSelect={(model) => {
                  setSelectedModel(model);
                  void createNode(model, true);
                }}
                onSetUp={(model) => void openExtensionForModel(model)}
              />
            </div>
          </div>
        )}

        {step === "extension" && selectedModel && (
          <div className={styles.expandedInner}>
            <div className={styles.expandedHeader}>
              <button type="button" className={styles.backBtn} aria-label="Back" onClick={() => setStep("model")} disabled={extensionSaving || isCreating}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                  <path d="M19 12H5M5 12l7-7M5 12l7 7" stroke="#637684" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <h1 className={styles.expandedTitle}>Set up your extension</h1>
            </div>
            <p className={styles.extensionSubtitle}>
              Customize this extension with important information and we'll do the rest.
            </p>
            <div className={styles.expandedForm}>
              <div className={styles.extensionProviderHeader}>
                <span className={styles.extensionProviderName}>{selectedModel.provider} Platform</span>
              </div>

              <div className={styles.extensionField}>
                <label htmlFor="node-ext-api-key" className={styles.extensionLabel}>
                  API key <span className={styles.required}>*</span>
                </label>
                <p className={styles.extensionHint}>
                  This key will be used for API calls. This will use whatever permissions you have correlated with this API key. <em>This key is stored with encryption in a secure enclave.</em>
                </p>
                <input
                  id="node-ext-api-key"
                  type="password"
                  autoComplete="off"
                  value={extensionConfig.apiKey}
                  onChange={(e) => setExtensionConfig((c) => ({ ...c, apiKey: e.target.value }))}
                  placeholder={savedMasks.apiKey ? `Saved: ${savedMasks.apiKey}. Leave blank to keep it.` : "sk-..."}
                  className={styles.expandedInput}
                />
              </div>

              <div className={styles.extensionField}>
                <label htmlFor="node-ext-org-id" className={styles.extensionLabel}>Organization ID</label>
                <p className={styles.extensionHint}>
                  If this API key is correlated with an organization, type the organization ID and we'll use in API calls. <em>This value is stored with encryption in a secure enclave.</em>
                </p>
                <input
                  id="node-ext-org-id"
                  type="text"
                  autoComplete="off"
                  value={extensionConfig.organizationID}
                  onChange={(e) => setExtensionConfig((c) => ({ ...c, organizationID: e.target.value }))}
                  placeholder={savedMasks.organizationID ? `Saved: ${savedMasks.organizationID}. Leave blank to keep it.` : "org-..."}
                  className={styles.expandedInput}
                />
              </div>

              <div className={styles.extensionField}>
                <label htmlFor="node-ext-project-id" className={styles.extensionLabel}>Project ID</label>
                <p className={styles.extensionHint}>
                  If this API key is correlated with a specific project, type the project ID and we'll use in API calls. <em>This value is stored with encryption in a secure enclave.</em>
                </p>
                <input
                  id="node-ext-project-id"
                  type="text"
                  autoComplete="off"
                  value={extensionConfig.projectID}
                  onChange={(e) => setExtensionConfig((c) => ({ ...c, projectID: e.target.value }))}
                  placeholder={savedMasks.projectID ? `Saved: ${savedMasks.projectID}. Leave blank to keep it.` : "proj-..."}
                  className={styles.expandedInput}
                />
              </div>

              <div className={styles.extensionField}>
                <label htmlFor="node-ext-admin-key" className={styles.extensionLabel}>Admin key</label>
                <p className={styles.extensionHint}>
                  This key will be used for programmatic administration of your account. An example of this usage would be to update projects, billing, or other general administration. <em>This key is stored with encryption in a secure enclave.</em>
                </p>
                <input
                  id="node-ext-admin-key"
                  type="password"
                  autoComplete="off"
                  value={extensionConfig.adminKey}
                  onChange={(e) => setExtensionConfig((c) => ({ ...c, adminKey: e.target.value }))}
                  placeholder={savedMasks.adminKey ? `Saved: ${savedMasks.adminKey}. Leave blank to keep it.` : "sk-admin-..."}
                  className={styles.expandedInput}
                />
              </div>

              {error && <p className={styles.error} role="alert">{error}</p>}

              <div className={styles.expandedActions}>
                <button
                  type="button"
                  className={styles.skipBtn}
                  onClick={() => void createNode(selectedModel, true)}
                  disabled={extensionSaving || isCreating}
                >
                  Skip for now
                </button>
                <button
                  type="button"
                  className={styles.continueBtn}
                  onClick={() => void handleExtensionSave()}
                  disabled={extensionSaving || isCreating || !canFinishExtension}
                >
                  {extensionSaving ? "Saving..." : isCreating ? "Creating..." : "Finish"}
                </button>
              </div>
            </div>
          </div>
        )}

        {step === "knowledge" && createdNode && createdNode.id && (
          <div className={styles.expandedInner}>
            <div className={styles.expandedHeader}>
              <h1 className={styles.expandedTitle}>Resources for {createdNode.name}</h1>
            </div>
            <div className={styles.expandedForm}>
              <KnowledgeLinkStep
                nodeID={createdNode.id}
                nodeName={createdNode.name}
                onDone={() => finish(createdNode.id)}
              />
            </div>
          </div>
        )}

      </div>
    </>
  );
};

export default CreateNodePopup;
