import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const transpile = async (path, imports = {}) => {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  let { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  for (const [specifier, url] of Object.entries(imports)) outputText = outputText.replaceAll(`"${specifier}"`, `"${url}"`);
  return `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`;
};

const lib = await import(
  await transpile("../src/lib/usageTeam.ts", {
    "./billing": await transpile("../src/lib/billing.ts"),
  })
);

test("period navigation", () => {
  const now = new Date("2026-12-29T10:00:00Z");
  assert.equal(lib.currentPeriod(now), "2026-12");
  assert.equal(lib.shiftPeriod("2026-12", -1), "2026-11");
  assert.equal(lib.shiftPeriod("2026-01", -1), "2025-12");
  assert.equal(lib.shiftPeriod("2026-12", 1), "2027-01");
  assert.equal(lib.shiftPeriod("bad", 1), "bad");
  assert.equal(lib.canGoNext("2026-12", now), false);
  assert.equal(lib.canGoNext("2026-11", now), true);
  assert.equal(lib.periodTitle("2026-03"), "March 2026");
  assert.equal(lib.periodTitle("nope"), "nope");
});

test("org usage visibility", () => {
  assert.equal(lib.canSeeOrgUsage({ orgRole: "owner", primaryOrgIsShared: true }), true);
  assert.equal(lib.canSeeOrgUsage({ orgRole: "admin", primaryOrgIsShared: true }), true);
  assert.equal(lib.canSeeOrgUsage({ orgRole: "member", primaryOrgIsShared: true }), false);
  assert.equal(lib.canSeeOrgUsage({ orgRole: "owner", primaryOrgIsShared: false }), false);
  assert.equal(lib.canSeeOrgUsage({ primaryOrgIsShared: true }), false);
});

test("subscription action follows credits and billing rights", () => {
  assert.equal(lib.subscriptionAction("free", true, false), "Upgrade");
  assert.equal(lib.subscriptionAction("pro", true, false), "Top up");
  assert.equal(lib.subscriptionAction("team", true, true), "Top up");
  assert.equal(lib.subscriptionAction("team", true, false), "View Plan");
  assert.equal(lib.subscriptionAction("enterprise", true, true), "View Plan");
  assert.equal(lib.subscriptionAction("free", false, false), "View Plan");
  assert.equal(lib.subscriptionAction(undefined, true, false), "Upgrade");
});

test("billed-via label and org rows", () => {
  assert.equal(lib.billedViaLabel("Acme"), "Billed via Acme");
  assert.equal(lib.billedViaLabel(null), "Personal");
  const summary = { platformTokensUsed: 10, userProvidedTokensUsed: 5, localTokensUsed: 2, engineTokensUsed: 0 };
  assert.deepEqual(lib.orgUsageRows(summary).map((row) => row.label), ["Platform", "Your API keys", "On-device", "Total tokens (all sources)"]);
  assert.equal(lib.orgUsageRows(summary).at(-1).tokens, 17);
  assert.equal(lib.orgUsageRows({ ...summary, engineTokensUsed: 3 }).at(-1).tokens, 20);
  assert.equal(lib.orgUsageEmpty({ platformTokensUsed: 0, userProvidedTokensUsed: 0, localTokensUsed: 0, engineTokensUsed: 0 }), true);
  assert.equal(lib.orgUsageEmpty(summary), false);
});
