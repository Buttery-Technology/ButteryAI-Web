import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const load = async (path) => {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
};

const lib = await load("../src/lib/modelPicker.ts");
const links = await load("../src/lib/nodeLinks.ts");

const model = (over) => ({ id: "1", name: "Alpha", provider: "Anthropic", modelId: "alpha-1", categories: [], strengthScores: {}, ...over });

test("labels cover every Mac strength and category, with a readable fallback", () => {
  assert.equal(lib.strengthLabel("agentic_coding"), "Agentic");
  assert.equal(lib.strengthLabel("instruction_following"), "Instructions");
  assert.equal(lib.strengthLabel("summarization"), "Summary");
  assert.equal(lib.strengthLabel("new_skill"), "New Skill");
  assert.equal(lib.categoryLabel("open_source"), "Open Source");
  assert.equal(lib.categoryLabel("enterprise"), "Enterprise");
  assert.equal(lib.categoryLabel("on_device"), "On Device");
});

test("modelStrengths keeps scores at the threshold or above, highest first", () => {
  const strengths = lib.modelStrengths(model({ strengthScores: { math: 75, coding: 90, vision: 69, research: 75 } }));
  assert.deepEqual(strengths, ["coding", "math", "research"]);
  assert.deepEqual(lib.modelStrengths({ strengthScores: undefined }), []);
});

test("splitTags shows four and counts the rest", () => {
  assert.deepEqual(lib.splitTags(["a", "b", "c", "d", "e", "f"]), { shown: ["a", "b", "c", "d"], more: 2 });
  assert.deepEqual(lib.splitTags(["a"]), { shown: ["a"], more: 0 });
});

test("outputLabel is thousands of tokens", () => {
  assert.equal(lib.outputLabel(8192), "8K");
  assert.equal(lib.outputLabel(128000), "128K");
  assert.equal(lib.outputLabel(500), null);
  assert.equal(lib.outputLabel(undefined), null);
});

test("modelCountLabel pluralises", () => {
  assert.equal(lib.modelCountLabel(1), "1 model");
  assert.equal(lib.modelCountLabel(0), "0 models");
  assert.equal(lib.modelCountLabel(12), "12 models");
});

test("sortModels is by name, numeric aware, and does not mutate", () => {
  const input = [model({ id: "a", name: "Model 10" }), model({ id: "b", name: "model 2" }), model({ id: "c", name: "Alpha" })];
  assert.deepEqual(lib.sortModels(input).map((m) => m.id), ["c", "b", "a"]);
  assert.deepEqual(input.map((m) => m.id), ["a", "b", "c"]);
});

test("filterModels combines search, category and strength", () => {
  const models = [
    model({ id: "1", name: "Sonnet", categories: ["flagship"], strengthScores: { coding: 90 } }),
    model({ id: "2", name: "Haiku", categories: ["fast"], strengthScores: { coding: 75, math: 80 } }),
    model({ id: "3", name: "Mini", provider: "OpenAI", modelId: "gpt-mini", categories: ["fast"], strengthScores: { vision: 40 } }),
  ];
  const none = { search: "", category: null, strength: null };
  assert.equal(lib.filterModels(models, none).length, 3);
  assert.deepEqual(lib.filterModels(models, { ...none, search: "GPT" }).map((m) => m.id), ["3"]);
  assert.deepEqual(lib.filterModels(models, { ...none, category: "fast" }).map((m) => m.id), ["2", "3"]);
  assert.deepEqual(lib.filterModels(models, { ...none, strength: "coding" }).map((m) => m.id), ["1", "2"]);
  assert.deepEqual(lib.filterModels(models, { ...none, strength: "vision" }).map((m) => m.id), []);
  assert.deepEqual(lib.filterModels(models, { search: "haiku", category: "fast", strength: "math" }).map((m) => m.id), ["2"]);
});

test("availableCategories and availableStrengths follow the Mac order, extras last", () => {
  const models = [
    model({ categories: ["fast", "zzz", "flagship"], strengthScores: { math: 80, coding: 80, odd: 99 } }),
    model({ categories: ["enterprise"], strengthScores: { vision: 10 } }),
  ];
  assert.deepEqual(lib.availableCategories(models), ["flagship", "fast", "enterprise", "zzz"]);
  assert.deepEqual(lib.availableStrengths(models), ["coding", "math", "odd"]);
});

test("configuredProviders counts saved keys, platform mode and ButteryAI-covered providers", () => {
  const set = lib.configuredProviders([
    { provider: "OpenAI", apiKey: "sk-...abcde" },
    { provider: "google", apiKey: "" },
    { provider: "mistral", apiKey: null },
    { provider: "meta" },
    { provider: "DeepInfra", mode: "platform" },
    { provider: "xai", mode: "user", apiKey: "" },
  ]);
  assert.deepEqual([...set].sort(), ["anthropic", "deepinfra", "openai"]);
  assert.equal(lib.isConfigured({ provider: "ANTHROPIC" }, set), true);
  assert.equal(lib.isConfigured({ provider: "openai" }, set), true);
  assert.equal(lib.isConfigured({ provider: "Google" }, set), false);
  assert.equal(lib.isConfigured({ provider: "xai" }, set), false);
  assert.equal(lib.isConfigured({ provider: "Google" }, null), true);
});

test("configuredProviders covers anthropic with no configs at all", () => {
  const set = lib.configuredProviders([]);
  assert.equal(lib.isConfigured({ provider: "anthropic" }, set), true);
  assert.equal(lib.isConfigured({ provider: "openai" }, set), false);
});

test("nodeKnowledgePath encodes both ids", () => {
  assert.equal(links.nodeKnowledgePath("n/1", "k 2"), "/nodes/n%2F1/knowledge/k%202");
});

test("an already-linked 409 counts as linked, other 409s do not", () => {
  assert.equal(links.isAlreadyLinked(409, "Knowledge item is already linked to this node."), true);
  assert.equal(links.isAlreadyLinked(409, "Something else"), false);
  assert.equal(links.isAlreadyLinked(403, "Knowledge item is already linked to this node."), false);
});

test("summarizeLinks splits successes and failures and fills blank messages", () => {
  const { linked, failed } = links.summarizeLinks([
    { id: "a", name: "A", ok: true },
    { id: "b", name: "B", ok: false, message: "Knowledge item not found." },
    { id: "c", name: "C", ok: false, message: "  " },
  ]);
  assert.deepEqual(linked, ["a"]);
  assert.deepEqual(failed, [
    { id: "b", name: "B", message: "Knowledge item not found." },
    { id: "c", name: "C", message: "Couldn\u2019t link this item." },
  ]);
  assert.equal(links.linkFailureLine(failed[0]), "B: Knowledge item not found.");
});

test("failure heading and save label", () => {
  assert.equal(links.linkFailureHeading(1), "1 item couldn\u2019t be linked.");
  assert.equal(links.linkFailureHeading(3), "3 items couldn\u2019t be linked.");
  assert.equal(links.saveButtonLabel(0, false), "Finish");
  assert.equal(links.saveButtonLabel(2, false), "Save and finish");
  assert.equal(links.saveButtonLabel(2, true), "Saving\u2026");
});
