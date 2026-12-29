import { useCallback, useEffect, useRef, useState } from "react";
import { GET_AI_MODEL_CATALOG, GET_USER_EXTENSION_CONFIGS } from "../api";
import { configuredProviders, sortModels, type CatalogModel, type ProviderConfigSummary } from "../lib/modelPicker";
import { requestOrg } from "../lib/orgRequest";

interface CatalogResponse {
  models?: CatalogModel[];
}

interface ConfigsResponse {
  configs?: ProviderConfigSummary[];
}

export function useModelCatalog(enabled: boolean) {
  const [models, setModels] = useState<CatalogModel[]>([]);
  const [configured, setConfigured] = useState<ReadonlySet<string> | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const sequence = useRef(0);

  const load = useCallback(async () => {
    const id = ++sequence.current;
    setStatus("loading");
    setError(null);
    const [catalog, configs] = await Promise.all([
      requestOrg<CatalogResponse>(GET_AI_MODEL_CATALOG(), { fallback: "Couldn't load models. Try again." }),
      requestOrg<ConfigsResponse>(GET_USER_EXTENSION_CONFIGS()),
    ]);
    if (id !== sequence.current) return;
    if (!catalog.ok) {
      setError(catalog.message);
      setStatus("error");
      return;
    }
    const active = (catalog.data?.models ?? []).filter((model) => model.isActive !== false);
    setModels(sortModels(active));
    setConfigured(configs.ok ? configuredProviders(configs.data?.configs ?? []) : null);
    setStatus("ready");
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void load();
    return () => {
      sequence.current++;
    };
  }, [enabled, load]);

  return { models, configured, status, error, reload: load };
}
