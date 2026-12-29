import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const load = async (path) => {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
};

const { planCTA, planPrice, tierRank, showManageBilling, teamMinimumSeats, clampSeats, isStripeURL } = await load("../src/lib/billing.ts");

const plan = (tier, displayName, priceId = "price_1") => ({ tier, displayName, priceId });

test("tier rank orders the plans and treats unknown as free", () => {
  assert.deepEqual(["free", "pro", "team", "enterprise", "weird", null].map(tierRank), [0, 1, 2, 3, 0, 0]);
});

test("plan prices", () => {
  assert.deepEqual(planPrice({ tier: "free", currentMonthlyPriceCents: 0, currency: "usd" }), { amount: "$0", unit: "forever" });
  assert.deepEqual(planPrice({ tier: "pro", currentMonthlyPriceCents: 7500, currency: "usd" }), { amount: "$75", unit: "/ month" });
  assert.deepEqual(planPrice({ tier: "team", currentMonthlyPriceCents: 12500, currency: "usd" }), { amount: "$125", unit: "/ seat / month" });
  assert.deepEqual(planPrice({ tier: "enterprise", currentMonthlyPriceCents: 300000, currency: "usd" }), { amount: "Starting at $3,000", unit: "/ month" });
  assert.equal(planPrice({ tier: "pro", currentMonthlyPriceCents: 7550, currency: "usd" }).amount, "$75.50");
});

test("CTAs follow the Mac plan sheet", () => {
  assert.deepEqual(planCTA(plan("free", "Free"), "free", false), { action: "current", label: "Current plan", disabled: true });
  assert.deepEqual(planCTA(plan("pro", "Pro"), "free", false), { action: "checkout", label: "Upgrade to Pro", disabled: false });
  assert.deepEqual(planCTA(plan("team", "Team"), "pro", false), { action: "teamSetup", label: "Upgrade to Team", disabled: false });
  assert.deepEqual(planCTA(plan("pro", "Pro"), "team", true), { action: "portal", label: "Downgrade to Pro", disabled: false });
  assert.deepEqual(planCTA(plan("free", "Free"), "pro", false), { action: "portal", label: "Switch to Free", disabled: false });
  assert.deepEqual(planCTA(plan("enterprise", "Enterprise", null), "team", true), { action: "contactSales", label: "Contact sales", disabled: false });
  assert.deepEqual(planCTA(plan("team", "Team"), "team", true), { action: "manageSeats", label: "Manage seats", disabled: false });
  assert.deepEqual(planCTA(plan("team", "Team"), "team", false), { action: "current", label: "Current plan", disabled: true });
  assert.deepEqual(planCTA(plan("pro", "Pro", null), "free", false), { action: "unavailable", label: "Upgrade to Pro", disabled: true });
});

test("manage billing shows for paid plans the user can bill", () => {
  assert.equal(showManageBilling("free", true), false);
  assert.equal(showManageBilling("pro", false), true);
  assert.equal(showManageBilling("team", false), false);
  assert.equal(showManageBilling("team", true), true);
});

test("team seats", () => {
  assert.equal(teamMinimumSeats(null, 1), 3);
  assert.equal(teamMinimumSeats({ minimumSeats: 5 }, 2), 5);
  assert.equal(teamMinimumSeats({ minimumSeats: 3 }, 7), 7);
  assert.equal(clampSeats(2, 3), 3);
  assert.equal(clampSeats(80, 3), 50);
  assert.equal(clampSeats(Number.NaN, 4), 4);
  assert.equal(clampSeats(6.6, 3), 7);
});

test("only Stripe checkout and billing URLs are followed", () => {
  assert.equal(isStripeURL("https://checkout.stripe.com/c/pay/x"), true);
  assert.equal(isStripeURL("https://billing.stripe.com/p/session/x"), true);
  for (const bad of ["http://billing.stripe.com/x", "https://evil.com/?billing.stripe.com", "https://billing.stripe.com.evil.com/", "https://u:p@billing.stripe.com/", "https://billing.stripe.com:444/", "javascript:alert(1)", 5, null]) {
    assert.equal(isStripeURL(bad), false, String(bad));
  }
});
