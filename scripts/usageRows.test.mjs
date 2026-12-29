import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const load = async (path) => {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
};

const { budgetView, breakdownRows, cacheCaption, periodLabel, periodEndLabel, formatTokens, breakdownFooter } = await load("../src/lib/usageRows.ts");

test("token formatting", () => {
  assert.deepEqual([999, 1500, 2_500_000].map(formatTokens), ["999", "1.5K", "2.5M"]);
});

test("budget tones, labels and pool title", () => {
  const base = { platformTokensUsed: 123456, platformTokensLimit: 500000, percentage: 0.25 };
  assert.deepEqual(budgetView(base), {
    title: "Plan allowance", unlimited: false, percentLabel: "25%", fraction: 0.25, tone: "ok",
    usedLabel: "123.5K of 500.0K used this period", overage: false, paused: false,
  });
  assert.equal(budgetView({ ...base, percentage: 0.8 }).tone, "warn");
  assert.equal(budgetView({ ...base, orgPooledPlatformUsed: 1 }).title, "Organization token pool");
  const pooled = budgetView({ platformTokensUsed: 3_100_000, platformUsed: 40_000, orgPooledPlatformUsed: 3_100_000, platformTokensLimit: 5_000_000, percentage: 0.62 });
  assert.equal(pooled.usedLabel, "3.1M of 5.0M used this period");
  assert.equal(budgetView({ platformUsed: 40_000, platformTokensLimit: 5_000_000 }).usedLabel, "40.0K of 5.0M used this period");
  const over = budgetView({ ...base, percentage: 1.3 });
  assert.equal(over.tone, "over");
  assert.equal(over.fraction, 1);
  assert.equal(over.paused, true);
  assert.equal(budgetView({ ...base, percentage: 1.3, overageEnabled: true }).overage, true);
  const unlimited = budgetView({ platformTokensUsed: 5, platformTokensLimit: -1, percentage: 0 });
  assert.equal(unlimited.percentLabel, "Unlimited");
  assert.equal(unlimited.usedLabel, null);
  assert.equal(unlimited.paused, false);
});

test("period labels use the inclusive end", () => {
  const summary = { billingPeriod: "2026-12", period: { start: "2026-12-01T00:00:00Z", end: "2027-01-01T00:00:00Z" } };
  assert.equal(periodLabel(summary), "Dec 1 – Dec 31");
  assert.equal(periodLabel({ billingPeriod: "2026-12" }), "2026-12");
  assert.equal(periodEndLabel(summary), "Jan 1");
  assert.equal(periodEndLabel({}), null);
});

test("breakdown rows in token mode and credits mode", () => {
  const summary = { platformTokensUsed: 100, platformUsed: 120, engineTokensUsed: 30, userProvidedTokensUsed: 7, localTokensUsed: 3, platformTokensLimit: 1000 };
  assert.deepEqual(breakdownRows(summary, { creditsMode: false, freeTier: true }), [
    { label: "Billed to your plan", tokens: 120 },
    { label: "Covered by ButteryAI (capped)", tokens: 30 },
    { label: "Your API keys", tokens: 7 },
    { label: "On-device", tokens: 3 },
    { label: "Total tokens (all sources)", tokens: 160, total: true },
  ]);
  assert.deepEqual(breakdownRows({ ...summary, engineTokensUsed: 0, platformTokensLimit: -1 }, { creditsMode: false, freeTier: false }).map((r) => r.label), [
    "Used on your unlimited plan", "Your API keys", "On-device", "Total tokens (all sources)",
  ]);
  assert.deepEqual(breakdownRows(summary, { creditsMode: true, freeTier: false }), [
    { label: "Billed in credits", tokens: 150 },
    { label: "Your API keys (free)", tokens: 7 },
    { label: "Local (free)", tokens: 3 },
    { label: "Total tokens (all sources)", tokens: 160, total: true },
  ]);
});

test("cache caption and footer", () => {
  assert.equal(cacheCaption({ cachedInputTokens: 2000, reasoningTokens: 5 }), "Includes cache read 2.0K · reasoning 5");
  assert.equal(cacheCaption({}), null);
  assert.equal(breakdownFooter({ creditsMode: true, freeTier: true }), null);
  assert.match(breakdownFooter({ creditsMode: false, freeTier: true }), /separate monthly cloud allowance/);
  assert.doesNotMatch(breakdownFooter({ creditsMode: false, freeTier: false }), /Free plan/);
});
