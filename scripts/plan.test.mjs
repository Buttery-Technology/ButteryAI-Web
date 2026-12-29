import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const moduleURL = (source) => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const transpile = async (path) => {
  const { outputText } = ts.transpileModule(await readFile(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  });
  return { outputText, url: moduleURL(outputText) };
};
const { planLabel } = await import((await transpile("../src/lib/plan.ts")).url);

const withTier = (planTier) => ({ subscription: { planTier } });

test("maps each tier to the Mac label", () => {
  assert.equal(planLabel(withTier("free")), "Free");
  assert.equal(planLabel(withTier("pro")), "Pro");
  assert.equal(planLabel(withTier("team")), "Team");
  assert.equal(planLabel(withTier("enterprise")), "Enterprise");
});

test("tolerates case and whitespace", () => {
  assert.equal(planLabel(withTier("PRO")), "Pro");
  assert.equal(planLabel(withTier(" Team ")), "Team");
});

test("unknown tier is Free", () => {
  assert.equal(planLabel(withTier("platinum")), "Free");
  assert.equal(planLabel(withTier("constructor")), "Free");
  assert.equal(planLabel(withTier("__proto__")), "Free");
});

test("missing data is a dash", () => {
  const dash = "\u2014";
  assert.equal(planLabel(undefined), dash);
  assert.equal(planLabel(null), dash);
  assert.equal(planLabel({}), dash);
  assert.equal(planLabel({ subscription: null }), dash);
  assert.equal(planLabel({ subscription: {} }), dash);
  assert.equal(planLabel(withTier("")), dash);
  assert.equal(planLabel(withTier("  ")), dash);
  assert.equal(planLabel(withTier(5)), dash);
});

test("Buttery staff resolves to Enterprise", () => {
  assert.equal(planLabel({ subscription: { planTier: "enterprise", status: "active" } }), "Enterprise");
});

test("ignores the legacy plan field", () => {
  assert.equal(planLabel({ plan: "pro" }), "\u2014");
});
