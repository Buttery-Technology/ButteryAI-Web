import { useState } from "react";
import { Link } from "react-router-dom";
import { useCardActivation } from "../../../common/SummaryCards/useCardActivation";
import { clickableCardProps } from "../../../lib/summaryCardAction";
import { useUserContext } from "@hooks";
import { GET_CLOUD } from "../../../api";
import { useOrgQuery } from "../../../hooks/useOrgQuery";
import { showCloudEntry, type CloudListing } from "../../../lib/cloud";
import { requestOrg } from "../../../lib/orgRequest";
import type { SummaryCard, Extension, ExtensionTemplate } from "../../../types/api";
import AccountSection from "./AccountSection";
import { ExtensionLogo } from "./ExtensionLogo";
import { SetUpExtension } from "./SetUpExtension";
import { SetUpExtensionForm } from "./SetUpExtensionForm";
import styles from "./Settings.module.scss";

interface Props {
  valueCards: SummaryCard[];
  trustCards: SummaryCard[];
  extensions: Extension[];
  extensionTemplates: ExtensionTemplate[];
  isLoading: boolean;
  onRefresh: () => void;
  clusterID?: string;
}

const CloudEntry = ({ clusterID }: { clusterID: string }) => {
  const { result } = useOrgQuery<CloudListing>(`cloud:${clusterID}`, () => requestOrg<CloudListing>(GET_CLOUD(clusterID)));
  if (!result?.ok || !showCloudEntry(result.data ?? null)) return null;
  return (
    <Link to="/dashboard/cloud" className={styles.apiKeysLink}>
      Buttery Cloud &rarr;
    </Link>
  );
};

const fallbackCards: SummaryCard[] = [
  { type: "value", header: "Summary", title: "—", description: "Loading...", actionType: "none", actionTarget: "", order: 1 },
  { type: "value", header: "Value", title: "—", description: "Loading...", actionType: "none", actionTarget: "", order: 2 },
  { type: "security", header: "Security", title: "—", description: "Loading...", actionType: "none", actionTarget: "", order: 3 },
  { type: "activity", header: "Activity", title: "—", description: "Loading...", actionType: "none", actionTarget: "", order: 4 },
];

const extensionFunctionLabel: Record<string, string> = {
  aiModel: "AI Model",
  all: "All Functions",
  storage: "Storage",
  analytics: "Analytics",
  advancedMetrics: "Advanced Metrics",
  mcp: "MCP",
};

const Settings = ({ valueCards, trustCards, extensions, extensionTemplates, isLoading, onRefresh, clusterID }: Props) => {
  const { signOut } = useUserContext();
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<ExtensionTemplate | null>(null);

  const activationFor = useCardActivation();

  const displayValueCards = valueCards.length > 0 ? valueCards : fallbackCards;
  const displayTrustCards = trustCards.length > 0 ? trustCards : fallbackCards;

  const valueSummary = displayValueCards.find((c) => c.header === "Summary");
  const trustSummary = displayTrustCards.find((c) => c.header === "Summary");

  return (
  <section className={styles.root}>
    <AccountSection />

    <div className={styles.section}>
      <div className={styles.sectionHeader}><strong>Knowledge Engine</strong></div>
      <p>{valueSummary?.metric != null ? `${valueSummary.title} Value Score` : "No values, knowledge, or experience learned yet."}</p>
      <ul className={styles.infoCards}>
        {displayValueCards.map((card, i) => {
          const activate = activationFor(card);
          return (
            <li
              key={card.header + i}
              className={`${card.status ? styles[card.status] : ""} ${activate ? styles.clickable : styles.noAction}`}
              {...clickableCardProps(activate)}
            >
              <h2>{card.header}</h2>
              <h3>{isLoading ? "—" : card.title}{card.trend === "up" ? " ↑" : card.trend === "down" ? " ↓" : ""}</h3>
              <p>{card.description}</p>
            </li>
          );
        })}
      </ul>
    </div>

    <div className={styles.section}>
      <div className={styles.sectionHeader}><strong>Trust Engine</strong></div>
      <p>{trustSummary?.metric != null ? `${trustSummary.title} Trust Score` : "No trust values or scores learned yet."}</p>
      <ul className={styles.infoCards}>
        {displayTrustCards.map((card, i) => {
          const activate = activationFor(card);
          return (
            <li
              key={card.header + i}
              className={`${card.status ? styles[card.status] : ""} ${activate ? styles.clickable : styles.noAction}`}
              {...clickableCardProps(activate)}
            >
              <h2>{card.header}</h2>
              <h3>{isLoading ? "—" : card.title}{card.trend === "up" ? " ↑" : card.trend === "down" ? " ↓" : ""}</h3>
              <p>{card.description}</p>
            </li>
          );
        })}
      </ul>
    </div>

    <div className={styles.section}>
      <div className={styles.sectionHeader}>
        <strong>Extensions</strong>
        <button className={styles.addButton} type="button" aria-label="Add extension" onClick={() => setShowSetupModal(true)} />
      </div>
      <p>Extensions allow you to extend or continue functionality or workflow through an application, API, or even a node.</p>
      {extensions.length > 0 ? (
        <ul className={styles.extensionCards}>
          {extensions.map((ext) => (
            <li key={ext.id} className={styles.extensionCard}>
              <ExtensionLogo />
              <h2>{ext.name}</h2>
              <h3>{ext.mainFunction ? (extensionFunctionLabel[ext.mainFunction.type] ?? ext.mainFunction.type) : ext.description}</h3>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.emptyState}>No extensions configured yet.</p>
      )}
    </div>

    <div className={styles.section}>
      <div className={styles.sectionHeader}><strong>Developer</strong></div>
      <p>Manage API keys for external integrations and scripts.</p>
      <Link to="/dashboard/api-keys" className={styles.apiKeysLink}>
        Manage API Keys &rarr;
      </Link>
      {clusterID && <CloudEntry clusterID={clusterID} />}
    </div>

    <button className={styles.logoutButton} onClick={signOut}>
      Log out
    </button>

    {showSetupModal && (
      <SetUpExtension
        templates={extensionTemplates}
        onSelect={(template) => {
          setShowSetupModal(false);
          setSelectedTemplate(template);
        }}
        onClose={() => setShowSetupModal(false)}
      />
    )}

    {selectedTemplate && (
      <SetUpExtensionForm
        template={selectedTemplate}
        onBack={() => {
          setSelectedTemplate(null);
          setShowSetupModal(true);
        }}
        onClose={() => setSelectedTemplate(null)}
        onFinish={() => { setSelectedTemplate(null); onRefresh(); }}
      />
    )}
  </section>
  );
};

export default Settings;
