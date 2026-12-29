import { useState } from "react";
import { SAVE_USER_EXTENSION_CONFIG } from "../../../api";
import { requestOrg } from "../../../lib/orgRequest";
import {
  allowsBlank,
  canSaveCredentials,
  connectionMode,
  credentialsBody,
  fieldHint,
  fieldLabel,
  formIntro,
  isSecretField,
  KEEP_SAVED_HINT,
  methodLabel,
  PLATFORM_COPY,
  platformBody,
  providerSaveError,
  savedValue,
  templateMethods,
  type ProviderMethod,
} from "../../../lib/providerKeys";
import type { ExtensionTemplate } from "../../../types/api";
import type { UserExtensionConfig } from "../../../types/billing";
import team from "../Team/Team.module.scss";
import { ExtensionLogo } from "./ExtensionLogo";
import styles from "./Account.module.scss";

interface Props {
  template: ExtensionTemplate;
  config: UserExtensionConfig | null;
  onSaved: () => void;
  onClose: () => void;
}

const ProviderAccountForm = ({ template, config, onSaved, onClose }: Props) => {
  const savedMode = config ? connectionMode(config) : null;
  const methods = templateMethods(template, savedMode);
  const replacing = savedMode === "user";
  const [method, setMethod] = useState<ProviderMethod>(savedMode === "platform" && methods.includes("platform") ? "platform" : (methods[0] ?? "api"));
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (body: Parameters<typeof SAVE_USER_EXTENSION_CONFIG>[0]) => {
    setBusy(true);
    setError(null);
    const result = await requestOrg(SAVE_USER_EXTENSION_CONFIG(body));
    if (!result.ok) {
      setError(providerSaveError(result));
      setBusy(false);
      return;
    }
    setBusy(false);
    onSaved();
  };

  return (
    <div className={team.panel} role="group" aria-label={template.name}>
      <div className={styles.serviceHead}>
        <ExtensionLogo logoUrl={template.logoUrl} />
        <h4>{template.name}</h4>
      </div>

      {methods.length > 1 && (
        <div className={team.formField}>
          <label htmlFor={`method-${template.provider}`}>Connection method</label>
          <select
            id={`method-${template.provider}`}
            value={method}
            disabled={busy}
            onChange={(event) => setMethod(event.target.value as ProviderMethod)}
          >
            {methods.map((option) => (
              <option key={option} value={option}>
                {methodLabel(option)}
              </option>
            ))}
          </select>
        </div>
      )}

      {method === "platform" ? (
        <>
          <p className={team.intro}>{PLATFORM_COPY}</p>
          <div className={team.formActions}>
            <button
              type="button"
              className={team.primaryButton}
              disabled={busy || savedMode === "platform"}
              onClick={() => void save(platformBody(template))}
            >
              {savedMode === "platform" ? "Managed by ButteryAI" : busy ? "Saving…" : "Use ButteryAI"}
            </button>
            <button type="button" className={team.ghostButton} disabled={busy} onClick={onClose}>
              Close
            </button>
          </div>
        </>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void save(credentialsBody(template, values));
          }}
        >
          <p className={team.intro}>{formIntro(template.name)}</p>
          {template.fields.map((field) => {
            const inputID = `provider-${template.provider}-${field.key}`;
            const saved = replacing ? savedValue(config, field.key) : "";
            return (
              <div key={field.key} className={team.formField}>
                <label htmlFor={inputID}>{fieldLabel(field)}</label>
                <input
                  id={inputID}
                  type={isSecretField(template, field.key) ? "password" : "text"}
                  value={values[field.key] ?? ""}
                  placeholder={saved || field.placeholder}
                  autoComplete="off"
                  spellCheck={false}
                  disabled={busy}
                  onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
                />
                <span className={styles.fieldHint}>{fieldHint(field)}</span>
                {replacing && allowsBlank(config, field) && <span className={styles.fieldHint}>{KEEP_SAVED_HINT}</span>}
              </div>
            );
          })}
          {error && (
            <p role="alert" className={team.error}>
              {error}
            </p>
          )}
          <div className={team.formActions}>
            <button type="submit" className={team.primaryButton} disabled={busy || !canSaveCredentials(template, values, config, replacing)}>
              {busy ? "Saving…" : replacing ? "Update Credentials" : "Save Credentials"}
            </button>
            <button type="button" className={team.ghostButton} disabled={busy} onClick={onClose}>
              Close
            </button>
          </div>
        </form>
      )}

      {method === "platform" && error && (
        <p role="alert" className={team.error}>
          {error}
        </p>
      )}
    </div>
  );
};

export default ProviderAccountForm;
