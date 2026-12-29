export interface CatalogModel {
  id: string;
  name: string;
  provider: string;
  modelId: string;
  family?: string;
  tier?: string;
  categories: string[];
  strengthScores: Record<string, number>;
  maxOutputTokens?: number;
  isActive?: boolean;
}

export interface ProviderConfigSummary {
  provider: string;
  apiKey?: string | null;
  mode?: string | null;
}

const PLATFORM_PROVIDERS: readonly string[] = ["anthropic"];

export interface ModelFilter {
  search: string;
  category: string | null;
  strength: string | null;
}

export const STRENGTH_LABELS: Record<string, string> = {
  coding: "Coding",
  agentic_coding: "Agentic",
  reasoning: "Reasoning",
  creative_writing: "Creative",
  professional_writing: "Writing",
  math: "Math",
  multilingual: "Multilingual",
  vision: "Vision",
  audio: "Audio",
  summarization: "Summary",
  instruction_following: "Instructions",
  research: "Research",
};

export const CATEGORY_LABELS: Record<string, string> = {
  flagship: "Flagship",
  fast: "Fast",
  lightweight: "Lightweight",
  free: "Free",
  open_source: "Open Source",
  reasoning: "Reasoning",
  multimodal: "Multimodal",
  enterprise: "Enterprise",
};

export const STRENGTH_THRESHOLD = 70;
export const MAX_STRENGTH_TAGS = 4;

const humanize = (key: string): string =>
  key
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

export const strengthLabel = (key: string): string => STRENGTH_LABELS[key] ?? humanize(key);

export const categoryLabel = (key: string): string => CATEGORY_LABELS[key] ?? humanize(key);

export function modelStrengths(model: Pick<CatalogModel, "strengthScores">): string[] {
  return Object.entries(model.strengthScores ?? {})
    .filter(([, score]) => typeof score === "number" && score >= STRENGTH_THRESHOLD)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([key]) => key);
}

export function splitTags(keys: string[], max = MAX_STRENGTH_TAGS): { shown: string[]; more: number } {
  return { shown: keys.slice(0, max), more: Math.max(0, keys.length - max) };
}

export function outputLabel(maxOutputTokens: number | undefined): string | null {
  if (typeof maxOutputTokens !== "number" || !(maxOutputTokens >= 1000)) return null;
  return `${Math.floor(maxOutputTokens / 1000)}K`;
}

export function modelCountLabel(count: number): string {
  return `${count} ${count === 1 ? "model" : "models"}`;
}

export function sortModels(models: CatalogModel[]): CatalogModel[] {
  return [...models].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }));
}

export function filterModels(models: CatalogModel[], filter: ModelFilter): CatalogModel[] {
  const query = filter.search.trim().toLowerCase();
  return models.filter((model) => {
    if (query) {
      const haystack = `${model.name} ${model.provider} ${model.modelId}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    if (filter.category && !model.categories.includes(filter.category)) return false;
    if (filter.strength && !modelStrengths(model).includes(filter.strength)) return false;
    return true;
  });
}

const orderedKeys = (found: Set<string>, preferred: string[]): string[] => {
  const known = preferred.filter((key) => found.has(key));
  const rest = [...found].filter((key) => !preferred.includes(key)).sort();
  return [...known, ...rest];
};

export function availableCategories(models: CatalogModel[]): string[] {
  const found = new Set<string>();
  for (const model of models) for (const key of model.categories) found.add(key);
  return orderedKeys(found, Object.keys(CATEGORY_LABELS));
}

export function availableStrengths(models: CatalogModel[]): string[] {
  const found = new Set<string>();
  for (const model of models) for (const key of modelStrengths(model)) found.add(key);
  return orderedKeys(found, Object.keys(STRENGTH_LABELS));
}

export const providerKey = (provider: string): string => provider.trim().toLowerCase();

export function configuredProviders(configs: ProviderConfigSummary[]): Set<string> {
  const keys = new Set<string>(PLATFORM_PROVIDERS);
  for (const config of configs) {
    const hasKey = typeof config.apiKey === "string" && config.apiKey.trim() !== "";
    if (hasKey || config.mode === "platform") keys.add(providerKey(config.provider));
  }
  return keys;
}

export function isConfigured(model: Pick<CatalogModel, "provider">, configured: ReadonlySet<string> | null): boolean {
  return configured === null || configured.has(providerKey(model.provider));
}
