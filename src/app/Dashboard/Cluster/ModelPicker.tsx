import { useMemo, useState } from "react";
import { useModelCatalog } from "../../../hooks/useModelCatalog";
import {
  availableCategories,
  availableStrengths,
  categoryLabel,
  filterModels,
  isConfigured,
  modelCountLabel,
  modelStrengths,
  outputLabel,
  splitTags,
  strengthLabel,
  type CatalogModel,
} from "../../../lib/modelPicker";
import { CLOUD_CREDITS_NOTE } from "../../../lib/usage";
import styles from "./ModelPicker.module.scss";

interface Props {
  selectedID?: string;
  busyID?: string | null;
  disabled?: boolean;
  onSelect: (model: CatalogModel) => void;
  onSetUp: (model: CatalogModel) => void;
}

const ModelPicker = ({ selectedID, busyID, disabled, onSelect, onSetUp }: Props) => {
  const { models, configured, status, error, reload } = useModelCatalog(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [strength, setStrength] = useState<string | null>(null);

  const categories = useMemo(() => availableCategories(models), [models]);
  const strengths = useMemo(() => availableStrengths(models), [models]);
  const visible = useMemo(() => filterModels(models, { search, category, strength }), [models, search, category, strength]);

  return (
    <div className={styles.root}>
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search models..."
        aria-label="Search models"
        className={styles.search}
      />
      <p className={styles.note}>{CLOUD_CREDITS_NOTE}</p>

      {status === "ready" && categories.length > 0 && (
        <div className={styles.chipGroup} role="group" aria-label="Categories">
          <span className={styles.chipLabel}>Categories</span>
          {categories.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={category === key}
              className={category === key ? styles.chipActive : styles.chip}
              onClick={() => setCategory(category === key ? null : key)}
            >
              {categoryLabel(key)}
            </button>
          ))}
        </div>
      )}
      {status === "ready" && strengths.length > 0 && (
        <div className={styles.chipGroup} role="group" aria-label="Strengths">
          <span className={styles.chipLabel}>Strengths</span>
          {strengths.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={strength === key}
              className={strength === key ? styles.chipActive : styles.chip}
              onClick={() => setStrength(strength === key ? null : key)}
            >
              {strengthLabel(key)}
            </button>
          ))}
        </div>
      )}

      {(status === "loading" || status === "idle") && <p className={styles.status}>Loading models...</p>}
      {status === "error" && (
        <div className={styles.status}>
          <p className={styles.error} role="alert">{error}</p>
          <button type="button" className={styles.retry} onClick={() => void reload()}>Try Again</button>
        </div>
      )}
      {status === "ready" && models.length === 0 && (
        <p className={styles.status}>No models found. Models will appear here once they are added to the system.</p>
      )}
      {status === "ready" && models.length > 0 && (
        <p className={styles.count} aria-live="polite">{modelCountLabel(visible.length)}</p>
      )}
      {status === "ready" && models.length > 0 && visible.length === 0 && <p className={styles.status}>No models match.</p>}

      <ul className={styles.list}>
        {visible.map((model) => {
          const { shown, more } = splitTags(modelStrengths(model));
          const output = outputLabel(model.maxOutputTokens);
          const ready = isConfigured(model, configured);
          const busy = busyID === model.id;
          return (
            <li key={model.id} className={styles.card}>
              <div className={styles.cardMain}>
                <div className={styles.cardHead}>
                  <span className={styles.provider}>{model.provider}</span>
                  {selectedID === model.id && <span className={styles.current}>Current</span>}
                </div>
                <h3 className={styles.name}>{model.name}</h3>
                <div className={styles.tags}>
                  {shown.map((key) => (
                    <span key={key} className={styles.tag}>{strengthLabel(key)}</span>
                  ))}
                  {more > 0 && <span className={styles.tag}>+{more}</span>}
                  {model.categories.map((key) => (
                    <span key={key} className={styles.tagMuted}>{categoryLabel(key)}</span>
                  ))}
                  {output && <span className={styles.tagMuted}>{output}</span>}
                </div>
              </div>
              <div className={styles.action}>
                {!ready && <span className={styles.noKey}>No API key</span>}
                <button
                  type="button"
                  className={ready ? styles.selectBtn : styles.setUpBtn}
                  disabled={disabled}
                  onClick={() => (ready ? onSelect(model) : onSetUp(model))}
                  aria-label={`${ready ? "Select" : "Set Up"} ${model.name}`}
                >
                  {busy ? "Creating..." : ready ? "Select" : "Set Up"}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default ModelPicker;
