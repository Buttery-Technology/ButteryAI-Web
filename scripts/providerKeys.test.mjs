import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const load = async (path) => {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
};

const lib = await load("../src/lib/providerKeys.ts");

const field = (key, extra = {}) => ({ key, label: key, description: `${key} description`, isRequired: false, placeholder: "", ...extra });
const template = (extra = {}) => ({
  id: "t1", provider: "openai", name: "OpenAI", tagline: "Models", description: "Long", category: "aiModel",
  fields: [field("apiKey", { isRequired: true, description: "This key will be used for API calls." }), field("organizationID"), field("adminKey")],
  isActive: true, isComingSoon: false, sortOrder: 1, ...extra,
});

test("connection mode and saved subtitles", () => {
  assert.equal(lib.connectionMode({ mode: "platform" }), "platform");
  assert.equal(lib.connectionMode({ apiKey: "sk-...abcde" }), "user");
  assert.equal(lib.connectionMode({}), null);
  assert.equal(lib.savedSubtitle({ mode: "platform" }), "Managed by ButteryAI");
  assert.equal(lib.savedSubtitle({ mode: "user" }), "API credentials saved");
});

test("methods and service state", () => {
  assert.deepEqual(lib.templateMethods(template()), ["api"]);
  assert.deepEqual(lib.templateMethods(template({ provider: "anthropic" })), ["api", "platform"]);
  assert.deepEqual(lib.templateMethods(template({ isComingSoon: true })), []);
  assert.deepEqual(lib.templateMethods(template({ fields: [field("token")] })), []);
  assert.deepEqual(lib.templateMethods(template({ provider: "openai" }), "platform"), ["api", "platform"]);
  assert.deepEqual(lib.templateMethods(template({ provider: "openai" }), "user"), ["api"]);
  assert.deepEqual(lib.serviceState(template()), { state: "connect", label: "Connect" });
  assert.deepEqual(lib.serviceState(template({ isComingSoon: true })), { state: "comingSoon", label: "Coming soon" });
  assert.deepEqual(lib.serviceState(template({ isActive: false })), { state: "unavailable", label: "Unavailable" });
  assert.deepEqual(lib.serviceState(template({ fields: [] })), { state: "unavailable", label: "Unavailable" });
  assert.equal(lib.serviceDescription(template({ provider: "anthropic" })), "API credentials · ButteryAI — Models");
});

test("rows join configs to templates and exclude saved from services", () => {
  const openai = template();
  const other = template({ id: "t2", provider: "stripe", sortOrder: 0 });
  const configs = [{ id: "1", provider: "openai", mode: "user" }, { id: "2", provider: "gone", mode: "platform" }];
  const rows = lib.accountRows(configs, [openai, other]);
  assert.deepEqual(rows.map((row) => [row.name, row.subtitle]), [["OpenAI", "API credentials saved"], ["gone", "Managed by ButteryAI"]]);
  assert.equal(rows[1].template, null);
  assert.deepEqual(lib.availableServices(configs, [openai, other]).map((item) => item.provider), ["stripe"]);
});

test("field text", () => {
  assert.equal(lib.fieldLabel({ label: "Org", isRequired: false }), "Org (optional)");
  assert.equal(lib.fieldLabel({ label: "Key", isRequired: true }), "Key");
  assert.equal(lib.fieldHint({ key: "adminKey", description: "x" }), "Only add this key if ButteryAI needs administrative access.");
  assert.equal(lib.fieldHint({ key: "apiKey", description: "This key will be used for API calls. More." }), "ButteryAI can use the permissions you grant this key.");
  assert.equal(lib.fieldHint({ key: "projectID", description: "Your project" }), "Your project");
  assert.equal(lib.isSecretField({ provider: "openai" }, "apiKey"), true);
  assert.equal(lib.isSecretField({ provider: "openai" }, "organizationID"), false);
  assert.equal(lib.isSecretField({ provider: "webhook" }, "organizationID"), true);
  assert.equal(lib.formIntro("OpenAI"), "ButteryAI saves these credentials on the server to access OpenAI. Your local engine also uses the API key when available.");
});

test("save gating when connecting", () => {
  const t = template();
  assert.equal(lib.canSaveCredentials(t, {}, null, false), false);
  assert.equal(lib.canSaveCredentials(t, { apiKey: "  " }, null, false), false);
  assert.equal(lib.canSaveCredentials(t, { apiKey: "sk-1" }, null, false), true);
  const withRequiredOrg = template({ fields: [field("apiKey", { isRequired: true }), field("organizationID", { isRequired: true })] });
  assert.equal(lib.canSaveCredentials(withRequiredOrg, { apiKey: "sk-1" }, null, false), false);
  assert.equal(lib.canSaveCredentials(withRequiredOrg, { apiKey: "sk-1", organizationID: "o" }, null, false), true);
});

test("save gating when replacing keeps blanks", () => {
  const t = template();
  const saved = { apiKey: "sk-...abcde" };
  assert.equal(lib.canSaveCredentials(t, {}, saved, true), false);
  assert.equal(lib.canSaveCredentials(t, { organizationID: "org" }, saved, true), true);
  assert.equal(lib.canSaveCredentials(t, { apiKey: "sk-new" }, saved, true), true);
  assert.equal(lib.canSaveCredentials(t, { organizationID: "org" }, {}, true), false);
  assert.equal(lib.allowsBlank(saved, { key: "apiKey" }), true);
  assert.equal(lib.allowsBlank(saved, { key: "adminKey" }), false);
});

test("request bodies always carry mode and omit blanks", () => {
  const t = template();
  assert.deepEqual(lib.credentialsBody(t, { apiKey: " sk-1 ", organizationID: "", adminKey: "  ", junk: "x" }), { provider: "openai", mode: "user", apiKey: "sk-1" });
  assert.deepEqual(lib.credentialsBody(t, { organizationID: "org" }), { provider: "openai", mode: "user", organizationID: "org" });
  assert.deepEqual(lib.platformBody({ provider: "anthropic" }), { provider: "anthropic", mode: "platform" });
});

test("error text", () => {
  assert.equal(lib.providerSaveError({ status: 401, message: "x" }), "Sign in to ButteryAI to save this account.");
  assert.equal(lib.providerSaveError({ status: 0, kind: "network", message: "offline" }), "Couldn’t save the account. Check your connection and try again.");
  assert.equal(lib.providerSaveError({ status: 400, message: "Provider is required." }), "Provider is required.");
  assert.equal(lib.providerLoadError("accounts", 503), "The service for saved accounts is unavailable.");
  assert.equal(lib.providerLoadError("accounts", 500), "Couldn’t load saved accounts from the server. Try again.");
  assert.equal(lib.providerLoadError("catalog", 404), "The provider catalog is unavailable.");
  assert.equal(lib.providerLoadError("catalog", 500), "Couldn’t load the provider catalog. Try again.");
});
