import { FormEvent, useState } from "react";
import { CREATE_CLOUD_DEPLOYMENT } from "../../../api";
import {
  buildNodeManifest,
  cloudErrorMessage,
  emptyDraft,
  modelKey,
  providerLabel,
  type CloudDeployment,
  type CloudManifest,
  type CloudModel,
  type NodeDraft,
} from "../../../lib/cloud";
import { requestOrg } from "../../../lib/orgRequest";
import team from "../Team/Team.module.scss";
import styles from "./Cloud.module.scss";

interface Props {
  clusterID: string;
  models: CloudModel[];
  existing: CloudDeployment[];
  onCancel: () => void;
  onDeployed: (deployment: CloudDeployment) => void;
}

const DeployForm = ({ clusterID, models, existing, onCancel, onDeployed }: Props) => {
  const [draft, setDraft] = useState<NodeDraft>(() => ({ ...emptyDraft(), model: models.length === 1 ? models[0] : null }));
  const [review, setReview] = useState<CloudManifest | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (changes: Partial<NodeDraft>) => setDraft((current) => ({ ...current, ...changes }));

  const prepare = (event: FormEvent) => {
    event.preventDefault();
    const result = buildNodeManifest(draft, models, existing.map((d) => d.name), () => crypto.randomUUID());
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setError(null);
    setAgreed(false);
    setReview(result.manifest);
  };

  const publish = async () => {
    if (!review || !agreed || sending) return;
    setSending(true);
    setError(null);
    const result = await requestOrg<CloudDeployment>(CREATE_CLOUD_DEPLOYMENT(clusterID, review));
    setSending(false);
    if (!result.ok) {
      setError(result.kind === "network" ? cloudErrorMessage("network") : cloudErrorMessage(result.status));
      return;
    }
    if (!result.data || typeof result.data.id !== "string") {
      setError(cloudErrorMessage("bad-response"));
      return;
    }
    onDeployed(result.data);
  };

  if (review) {
    const node = review.nodes[0];
    return (
      <div className={team.panel}>
        <h4>Review deployment</h4>
        <p className={team.intro}>Buttery Cloud will receive the model and use case shown below.</p>
        <dl className={styles.review}>
          <dt>Name</dt>
          <dd>{review.name}</dd>
          <dt>Model</dt>
          <dd>
            {node.model} · {providerLabel(node.provider)}
          </dd>
          {node.topics && (
            <>
              <dt>Topics</dt>
              <dd>{node.topics.join(", ")}</dd>
            </>
          )}
          {node.keywords && (
            <>
              <dt>Keywords</dt>
              <dd>{node.keywords.join(", ")}</dd>
            </>
          )}
          {node.instructions && (
            <>
              <dt>Purpose and instructions</dt>
              <dd>{node.instructions}</dd>
            </>
          )}
        </dl>
        <label className={team.checkRow}>
          <input type="checkbox" checked={agreed} disabled={sending} onChange={(e) => setAgreed(e.target.checked)} />
          Share the selected configuration with Buttery Cloud. App and product requests use my plan.
        </label>
        {error && (
          <p role="alert" className={team.errorInline}>
            {error}
          </p>
        )}
        {sending && (
          <p role="status" className={team.hint}>
            Publishing…
          </p>
        )}
        <div className={team.formActions}>
          <button type="button" className={team.primaryButton} disabled={!agreed || sending} onClick={() => void publish()}>
            Deploy
          </button>
          <button type="button" className={team.ghostButton} disabled={sending} onClick={() => { setReview(null); setAgreed(false); setError(null); }}>
            Back
          </button>
          <button type="button" className={team.ghostButton} disabled={sending} onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <form className={team.panel} onSubmit={prepare}>
      <h4>Deploy to Buttery Cloud</h4>
      <div className={team.formRow}>
        <div className={team.formField}>
          <label htmlFor="cloudName">Deployment name</label>
          <input id="cloudName" type="text" value={draft.name} onChange={(e) => update({ name: e.target.value })} />
        </div>
        <div className={team.formField}>
          <label htmlFor="cloudModel">Model</label>
          <select
            id="cloudModel"
            value={draft.model ? modelKey(draft.model) : ""}
            onChange={(e) => update({ model: models.find((m) => modelKey(m) === e.target.value) ?? null })}
          >
            <option value="">Choose a model</option>
            {models.map((model) => (
              <option key={modelKey(model)} value={modelKey(model)}>
                {model.model} · {providerLabel(model.provider)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {existing.length > 0 && <p className={team.hint}>This creates a separate endpoint. Existing deployments and API keys stay active.</p>}
      <h5 className={team.subhead}>Use case</h5>
      <div className={team.formRow}>
        <div className={team.formField}>
          <label htmlFor="cloudTopics">Topics</label>
          <input id="cloudTopics" type="text" placeholder="e.g. swift, code review" value={draft.topics} onChange={(e) => update({ topics: e.target.value })} />
        </div>
        <div className={team.formField}>
          <label htmlFor="cloudKeywords">Keywords</label>
          <input
            id="cloudKeywords"
            type="text"
            placeholder="e.g. SwiftUI, Xcode, XCTest"
            value={draft.keywords}
            onChange={(e) => update({ keywords: e.target.value })}
          />
        </div>
      </div>
      <p className={team.hint}>Separate terms with commas.</p>
      <div className={team.formField}>
        <label htmlFor="cloudInstructions">Purpose and instructions (optional)</label>
        <textarea
          id="cloudInstructions"
          className={styles.textarea}
          placeholder="e.g. Review Swift changes for concurrency issues and suggest tests."
          value={draft.instructions}
          onChange={(e) => update({ instructions: e.target.value })}
        />
      </div>
      <p className={team.hint}>If cloud resources are unavailable, the request will fail. You can try again later.</p>
      <p className={team.hint}>Hosted nodes run text inference. Local tools, credentials and chat history on your Mac stay there.</p>
      {error && (
        <p role="alert" className={team.errorInline}>
          {error}
        </p>
      )}
      <div className={team.formActions}>
        <button type="submit" className={team.primaryButton} disabled={!draft.name.trim()}>
          Review…
        </button>
        <button type="button" className={team.ghostButton} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
};

export default DeployForm;
