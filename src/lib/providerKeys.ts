import type { ExtensionTemplate, ExtensionTemplateField } from "../types/api";
import type { UserExtensionConfig } from "../types/billing";

export type ProviderMode = "platform" | "user";
export type ProviderMethod = "api" | "platform";

export const ACCOUNTS_SUBTITLE = "Use API credentials to give ButteryAI access to a service.";
export const PLATFORM_COPY = "ButteryAI provides the API key when your plan supports this service. Usage counts toward your subscription.";
export const ADMIN_KEY_HINT = "Only add this key if ButteryAI needs administrative access.";
export const API_KEY_HINT = "ButteryAI can use the permissions you grant this key.";
export const KEEP_SAVED_HINT = "Leave blank to keep the saved value.";
export const SIGN_IN_TO_SAVE = "Sign in to ButteryAI to save this account.";
export const SAVE_FAILED = "Couldn’t save the account. Check your connection and try again.";

const METHOD_LABELS: Record<ProviderMethod, string> = { api: "API credentials", platform: "ButteryAI" };
const SECRET_KEYS = new Set(["apiKey", "adminKey"]);

export function methodLabel(method: ProviderMethod): string {
  return METHOD_LABELS[method];
}

export function formIntro(templateName: string): string {
  return `ButteryAI saves these credentials on the server to access ${templateName}. Your local engine also uses the API key when available.`;
}

export function connectionMode(config: Pick<UserExtensionConfig, "mode" | "apiKey">): ProviderMode | null {
  if (config.mode) return config.mode;
  return config.apiKey ? "user" : null;
}

export function savedSubtitle(config: Pick<UserExtensionConfig, "mode" | "apiKey">): string {
  return connectionMode(config) === "platform" ? "Managed by ButteryAI" : "API credentials saved";
}

export function templateMethods(template: ExtensionTemplate, saved?: ProviderMode | null): ProviderMethod[] {
  if (!template.isActive || template.isComingSoon) return [];
  const methods: ProviderMethod[] = [];
  if (template.fields.some((field) => field.key === "apiKey")) methods.push("api");
  if (template.provider === "anthropic" || template.id === "anthropic" || saved === "platform") methods.push("platform");
  return methods;
}

export type ServiceState = "connect" | "comingSoon" | "unavailable";

export function serviceState(template: ExtensionTemplate): { state: ServiceState; label: string } {
  if (template.isComingSoon) return { state: "comingSoon", label: "Coming soon" };
  if (!template.isActive || templateMethods(template).length === 0) return { state: "unavailable", label: "Unavailable" };
  return { state: "connect", label: "Connect" };
}

export function serviceDescription(template: ExtensionTemplate): string {
  const methods = templateMethods(template).map(methodLabel).join(" · ");
  const text = template.tagline || template.description;
  return [methods, text].filter(Boolean).join(" — ");
}

export interface AccountRow {
  provider: string;
  name: string;
  logoUrl?: string;
  subtitle: string;
  mode: ProviderMode | null;
  template: ExtensionTemplate | null;
  config: UserExtensionConfig;
}

export function accountRows(configs: UserExtensionConfig[], templates: ExtensionTemplate[]): AccountRow[] {
  return configs.map((config) => {
    const template = templates.find((candidate) => candidate.provider === config.provider) ?? null;
    return {
      provider: config.provider,
      name: template?.name ?? config.provider,
      logoUrl: template?.logoUrl,
      subtitle: savedSubtitle(config),
      mode: connectionMode(config),
      template,
      config,
    };
  });
}

export function availableServices(configs: UserExtensionConfig[], templates: ExtensionTemplate[]): ExtensionTemplate[] {
  const saved = new Set(configs.map((config) => config.provider));
  return templates.filter((template) => !saved.has(template.provider)).sort((a, b) => a.sortOrder - b.sortOrder);
}

export function isSecretField(template: Pick<ExtensionTemplate, "provider">, key: string): boolean {
  return SECRET_KEYS.has(key) || (key === "organizationID" && /webhook/i.test(template.provider));
}

export function fieldLabel(field: Pick<ExtensionTemplateField, "label" | "isRequired">): string {
  return field.isRequired ? field.label : `${field.label} (optional)`;
}

export function fieldHint(field: Pick<ExtensionTemplateField, "key" | "description">): string {
  if (field.key === "adminKey") return ADMIN_KEY_HINT;
  if (field.key === "apiKey" && field.description.startsWith("This key will be used for API calls.")) return API_KEY_HINT;
  return field.description;
}

type SavedValues = Pick<UserExtensionConfig, "apiKey" | "organizationID" | "projectID" | "adminKey">;

export function savedValue(config: SavedValues | null | undefined, key: string): string {
  const value = (config as Record<string, unknown> | null | undefined)?.[key];
  return typeof value === "string" ? value : "";
}

export function allowsBlank(config: SavedValues | null | undefined, field: Pick<ExtensionTemplateField, "key">): boolean {
  return savedValue(config, field.key) !== "";
}

export function canSaveCredentials(template: ExtensionTemplate, values: Record<string, string>, config: SavedValues | null | undefined, replacing: boolean): boolean {
  if (!templateMethods(template).includes("api")) return false;
  const typed = (key: string) => (values[key] ?? "").trim() !== "";
  const satisfied = (field: ExtensionTemplateField) => typed(field.key) || (replacing && allowsBlank(config, field));
  if (!template.fields.filter((field) => field.isRequired || field.key === "apiKey").every(satisfied)) return false;
  return !replacing || template.fields.some((field) => typed(field.key));
}

export interface SaveBody {
  provider: string;
  mode: ProviderMode;
  apiKey?: string;
  organizationID?: string;
  projectID?: string;
  adminKey?: string;
}

const BODY_KEYS = ["apiKey", "organizationID", "projectID", "adminKey"] as const;

export function credentialsBody(template: ExtensionTemplate, values: Record<string, string>): SaveBody {
  const body: SaveBody = { provider: template.provider, mode: "user" };
  for (const key of BODY_KEYS) {
    const value = (values[key] ?? "").trim();
    if (value !== "" && template.fields.some((field) => field.key === key)) body[key] = value;
  }
  return body;
}

export function platformBody(template: Pick<ExtensionTemplate, "provider">): SaveBody {
  return { provider: template.provider, mode: "platform" };
}

export function providerSaveError(error: { status: number; kind?: string; message: string }): string {
  if (error.status === 401) return SIGN_IN_TO_SAVE;
  if (error.kind === "network" || !error.message) return SAVE_FAILED;
  return error.message;
}

export function providerLoadError(what: "accounts" | "catalog", status: number): string {
  const unavailable = status === 404 || status === 503;
  if (what === "accounts") return unavailable ? "The service for saved accounts is unavailable." : "Couldn’t load saved accounts from the server. Try again.";
  return unavailable ? "The provider catalog is unavailable." : "Couldn’t load the provider catalog. Try again.";
}
