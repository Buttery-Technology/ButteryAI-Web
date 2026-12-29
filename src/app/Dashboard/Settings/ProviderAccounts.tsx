import { useState } from "react";
import { useUserContext } from "@hooks";
import { GET_USER_EXTENSION_CONFIGS, LIST_EXTENSION_TEMPLATES } from "../../../api";
import { useOrgQuery } from "../../../hooks/useOrgQuery";
import { requestOrg } from "../../../lib/orgRequest";
import {
  ACCOUNTS_SUBTITLE,
  accountRows,
  availableServices,
  providerLoadError,
  serviceDescription,
  serviceState,
} from "../../../lib/providerKeys";
import type { ExtensionTemplate } from "../../../types/api";
import type { UserExtensionConfig } from "../../../types/billing";
import team from "../Team/Team.module.scss";
import { ExtensionLogo } from "./ExtensionLogo";
import ProviderAccountForm from "./ProviderAccountForm";
import styles from "./Account.module.scss";

interface Editing {
  template: ExtensionTemplate;
  config: UserExtensionConfig | null;
}

const ProviderAccounts = ({ reloadKey }: { reloadKey: number }) => {
  const { user } = useUserContext();
  const key = user?.id ? `${user.id}:${reloadKey}` : null;
  const configsQuery = useOrgQuery<{ configs?: UserExtensionConfig[] }>(key, () =>
    requestOrg<{ configs?: UserExtensionConfig[] }>(GET_USER_EXTENSION_CONFIGS()),
  );
  const templatesQuery = useOrgQuery<{ templates?: ExtensionTemplate[] }>(key, () =>
    requestOrg<{ templates?: ExtensionTemplate[] }>(LIST_EXTENSION_TEMPLATES()),
  );
  const [editing, setEditing] = useState<Editing | null>(null);

  const configsResult = configsQuery.result;
  const templatesResult = templatesQuery.result;
  const configs = configsResult?.ok ? (configsResult.data?.configs ?? []) : [];
  const templates = templatesResult?.ok ? (templatesResult.data?.templates ?? []) : [];
  const configsError = configsResult && !configsResult.ok ? providerLoadError("accounts", configsResult.status) : null;
  const templatesError = templatesResult && !templatesResult.ok ? providerLoadError("catalog", templatesResult.status) : null;
  const isLoading = configsQuery.isLoading || templatesQuery.isLoading;
  const rows = accountRows(configs, templates);
  const services = availableServices(configs, templates);

  const saved = async () => {
    setEditing(null);
    await configsQuery.refetch();
  };

  return (
    <div className={team.panel}>
      <h4>{rows.length > 0 ? "Your accounts" : "Set up an account"}</h4>
      <p className={team.intro}>{ACCOUNTS_SUBTITLE}</p>

      {configsError && (
        <p role="alert" className={team.error}>
          {configsError}
        </p>
      )}
      {templatesError && (
        <p role="alert" className={team.error}>
          {templatesError}
        </p>
      )}

      {isLoading ? (
        <p className={team.hint}>Loading accounts…</p>
      ) : (
        <>
          {rows.length > 0 && (
            <ul className={team.rows}>
              {rows.map((row) => (
                <li key={row.provider} className={team.row}>
                  <div className={styles.accountRow}>
                    <ExtensionLogo logoUrl={row.logoUrl} />
                    <div className={team.rowMain}>
                      <span className={team.rowTitle}>{row.name}</span>
                      <span className={team.rowSub}>{row.subtitle}</span>
                    </div>
                  </div>
                  {row.template && (
                    <div className={team.rowActions}>
                      <button
                        type="button"
                        className={team.smallButton}
                        aria-label={`Manage ${row.name}`}
                        onClick={() => setEditing({ template: row.template!, config: row.config })}
                      >
                        Manage…
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}

          {editing && (
            <ProviderAccountForm
              key={editing.template.provider}
              template={editing.template}
              config={editing.config}
              onSaved={() => void saved()}
              onClose={() => setEditing(null)}
            />
          )}

          {services.length > 0 && (
            <>
              <h5 className={team.subhead}>Available services</h5>
              <div className={styles.serviceGrid}>
                {services.map((service) => {
                  const state = serviceState(service);
                  return (
                    <div key={service.provider} className={styles.service}>
                      <div className={styles.serviceHead}>
                        <ExtensionLogo logoUrl={service.logoUrl} />
                        <h5>{service.name}</h5>
                      </div>
                      <p>{serviceDescription(service)}</p>
                      <div className={styles.serviceAction}>
                        {state.state === "connect" ? (
                          <button
                            type="button"
                            className={team.smallButton}
                            aria-label={`Connect ${service.name}`}
                            onClick={() => setEditing({ template: service, config: null })}
                          >
                            {state.label}
                          </button>
                        ) : (
                          <span className={team.chip}>{state.label}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};

export default ProviderAccounts;
