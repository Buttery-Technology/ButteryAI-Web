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
const usage = await import((await transpile("../src/lib/usage.ts")).url);
const teamAccessURL = (await transpile("../src/lib/teamAccess.ts")).url;
const api = await (async () => {
  let { outputText } = await transpile("../src/api.ts");
  outputText = outputText.replaceAll("import.meta.env.VITE_API_URL", "undefined");
  assert.ok(outputText.includes('"./lib/teamAccess"'), "api.ts imports ./lib/teamAccess");
  return import(moduleURL(outputText.replaceAll('"./lib/teamAccess"', `"${teamAccessURL}"`)));
})();

const credits = (overrides = {}) => ({
  included: "15000",
  includedUsed: "3750",
  topUp: "4000",
  held: "0",
  available: "15250",
  periodEnd: "2027-01-01T00:00:00Z",
  pooled: false,
  enforced: true,
  ...overrides,
});

test("credits view reads whole-credit strings without rescaling", () => {
  const view = usage.creditsView({ credits: credits() });
  assert.deepEqual(view, {
    available: 15250,
    included: 15000,
    includedUsed: 3750,
    topUp: 4000,
    periodEnd: "2027-01-01T00:00:00Z",
    pooled: false,
    percentUsed: 25,
  });
});

test("credits view is null when credits are missing, not enforced or unreadable", () => {
  assert.equal(usage.creditsView(null), null);
  assert.equal(usage.creditsView({}), null);
  assert.equal(usage.creditsView({ credits: null }), null);
  assert.equal(usage.creditsView({ credits: credits({ enforced: false }) }), null);
  assert.equal(usage.creditsView({ credits: credits({ available: "" }) }), null);
  assert.equal(usage.creditsView({ credits: credits({ topUp: "lots" }) }), null);
});

test("percent used is clamped and absent without an allowance", () => {
  assert.equal(usage.creditsView({ credits: credits({ includedUsed: "99999" }) }).percentUsed, 100);
  assert.equal(usage.creditsView({ credits: credits({ includedUsed: "-5" }) }).percentUsed, 0);
  assert.equal(usage.creditsView({ credits: credits({ included: "0" }) }).percentUsed, null);
});

test("pooled is true only when the server says so", () => {
  assert.equal(usage.creditsView({ credits: credits({ pooled: true }) }).pooled, true);
  assert.equal(usage.creditsView({ credits: credits({ pooled: "yes" }) }).pooled, false);
});

test("credits format as whole numbers with separators", () => {
  assert.equal(usage.formatCredits(15250, "en-US"), "15,250");
  assert.equal(usage.formatCredits(999.9, "en-US"), "999");
  assert.equal(usage.formatCredits(-3, "en-US"), "0");
  assert.equal(usage.creditsLeftLabel(15250, "en-US"), "15,250 credits left");
  assert.equal(usage.creditsLeftLabel(1, "en-US"), "1 credit left");
  assert.equal(usage.creditsLeftLabel(0, "en-US"), "0 credits left");
});

test("top-up packs match the server pack ids and sizes", () => {
  assert.deepEqual(
    usage.TOP_UP_PACKS.map((p) => [p.id, p.credits, p.price]),
    [["usd12", 4000, "$12"], ["usd30", 10000, "$30"], ["usd120", 40000, "$120"]],
  );
});

test("a missing billing permission becomes an ask-an-owner message", () => {
  assert.equal(usage.topUpErrorMessage(403, "Missing required permission: billing.manage"), "Ask a team owner to add credits.");
  assert.equal(usage.topUpErrorMessage(403, "You don't have permission to do that."), "Ask a team owner to add credits.");
  assert.equal(
    usage.topUpErrorMessage(403, "Top-ups are for Pro and Team plans. Upgrade to buy more credits."),
    "Top-ups are for Pro and Team plans. Upgrade to buy more credits.",
  );
  assert.equal(usage.topUpErrorMessage(503, "Top-ups are not available."), "Top-ups are not available.");
});

test("only https stripe checkout urls are followed", () => {
  assert.equal(usage.isCheckoutURL("https://checkout.stripe.com/c/pay/cs_test_1"), true);
  assert.equal(usage.isCheckoutURL("https://evil.example/c/pay/cs_test_1"), false);
  assert.equal(usage.isCheckoutURL("https://checkout.stripe.com.evil.example/c/pay"), false);
  assert.equal(usage.isCheckoutURL("https://user@checkout.stripe.com/c/pay/cs_test_1"), false);
  assert.equal(usage.isCheckoutURL("https://checkout.stripe.com:8443/c/pay/cs_test_1"), false);
  assert.equal(usage.isCheckoutURL("http://checkout.stripe.com/c/pay/cs_test_1"), false);
  assert.equal(usage.isCheckoutURL("javascript:alert(1)"), false);
  assert.equal(usage.isCheckoutURL("not a url"), false);
  assert.equal(usage.isCheckoutURL(undefined), false);
});

test("usage helpers target the pinned routes with the session cookie", () => {
  const summary = api.GET_USAGE_SUMMARY();
  assert.equal(summary.url, "/api/usage/tokens/summary");
  assert.equal(summary.options.method, "GET");
  assert.equal(summary.options.credentials, "include");

  const checkout = api.CREATE_TOP_UP_CHECKOUT("usd30", "https://butteryai.com/dashboard/usage", "https://butteryai.com/dashboard/usage");
  assert.equal(checkout.url, "/api/subscriptions/topup");
  assert.equal(checkout.options.method, "POST");
  assert.equal(checkout.options.credentials, "include");
  assert.deepEqual(checkout.options.headers, { "Content-Type": "application/json" });
  assert.deepEqual(JSON.parse(checkout.options.body), {
    pack: "usd30",
    successURL: "https://butteryai.com/dashboard/usage",
    cancelURL: "https://butteryai.com/dashboard/usage",
  });
});

test("cloud credits note is one string with no coin or price wording", () => {
  assert.equal(usage.CLOUD_CREDITS_NOTE, "Cloud calls on ButteryAI use credits. Your own keys and local models are free.");
  assert.doesNotMatch(usage.CLOUD_CREDITS_NOTE, /coin|price/i);
});
