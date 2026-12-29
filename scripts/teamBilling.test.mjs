import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const moduleURL = (source) => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const transpile = async (path, imports = {}) => {
  let { outputText } = ts.transpileModule(await readFile(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  });
  for (const [specifier, url] of Object.entries(imports)) {
    assert.ok(outputText.includes(`"${specifier}"`), `${path} imports ${specifier}`);
    outputText = outputText.replaceAll(`"${specifier}"`, `"${url}"`);
  }
  return moduleURL(outputText);
};

const lib = await import(
  await transpile("../src/lib/teamBilling.ts", {
    "./billing": await transpile("../src/lib/billing.ts"),
    "./teamAccess": await transpile("../src/lib/teamAccess.ts"),
  })
);

const owner = { orgRole: "owner", orgPermissions: ["billing.manage", "members.manage"] };
const activeTeam = { planTier: "team", status: "active" };

test("canBill needs owner, billing.manage and an active Team subscription", () => {
  assert.equal(lib.canBillTeam(owner, activeTeam), true);
  assert.equal(lib.canBillTeam({ ...owner, orgRole: "admin" }, activeTeam), false);
  assert.equal(lib.canBillTeam({ orgRole: "owner", orgPermissions: ["members.manage"] }, activeTeam), false);
  assert.equal(lib.canBillTeam(owner, { planTier: "team", status: "past_due" }), false);
  assert.equal(lib.canBillTeam(owner, { planTier: "pro", status: "active" }), false);
  assert.equal(lib.canBillTeam(owner, null), false);
  assert.equal(lib.canBillTeam(null, activeTeam), false);
});

test("owned team orgs", () => {
  const access = { role: "owner", permissions: ["billing.manage"], isPersonal: false };
  assert.equal(lib.ownsTeamOrg(access), true);
  assert.equal(lib.ownsTeamOrg({ ...access, isPersonal: true }), false);
  assert.equal(lib.ownsTeamOrg({ ...access, role: "admin" }), false);
  assert.equal(lib.ownsTeamOrg({ ...access, permissions: [] }), false);
  assert.equal(lib.ownsTeamOrg(null), false);
});

test("return URL, org labels and name validation", () => {
  assert.equal(lib.checkoutReturnURL("https://butteryai.com"), "https://butteryai.com/dashboard/billing");
  assert.equal(lib.orgOptionLabel({ id: "7f1c2d3e-aaaa-bbbb", name: "Acme" }), "Acme · 7f1c2d3e");
  assert.equal(lib.orgNameError(" "), "Name must be between 1 and 255 characters.");
  assert.equal(lib.orgNameError("a".repeat(256)), "Name must be between 1 and 255 characters.");
  assert.equal(lib.orgNameError(" Acme "), null);
});

test("seat range, stepping and totals", () => {
  assert.deepEqual(lib.seatRange({ minimumSeats: 3 }, 1), { min: 3, max: 50 });
  assert.deepEqual(lib.seatRange({ minimumSeats: 3 }, 7), { min: 7, max: 50 });
  assert.deepEqual(lib.seatRange(null, 80), { min: 50, max: 50 });
  assert.equal(lib.stepSeats(3, -1, 3), 3);
  assert.equal(lib.stepSeats(50, 1, 3), 50);
  assert.equal(lib.stepSeats(5, 1, 3), 6);
  assert.equal(lib.seatRangeHint(3, 50), "Choose 3 to 50 seats, including your own.");
  assert.equal(lib.seatMonthlyTotal(4, { currentMonthlyPriceCents: 12500, currency: "usd" }), "$500");
  assert.equal(lib.seatApproval(4, "Acme"), "I approve 4 seats for Acme at the amount shown.");
  assert.equal(lib.seatsUpdatedMessage(6), "Team seats updated to 6.");
});

test("submit gating", () => {
  assert.equal(lib.canSubmitSeats(false, 5, null), false);
  assert.equal(lib.canSubmitSeats(true, 5, null), true);
  assert.equal(lib.canSubmitSeats(true, 5, 5), false);
  assert.equal(lib.canSubmitSeats(true, 6, 5), true);
});

test("403 shows the owner message, other errors keep the server text", () => {
  assert.equal(lib.billingErrorMessage(403, "Select a shared organization where you have billing.manage permission."), "Only the owner of a team organization can manage billing.");
  assert.equal(lib.billingErrorMessage(409, "A subscription already exists. Manage the existing subscription before starting another."), "A subscription already exists. Manage the existing subscription before starting another.");
  assert.equal(lib.billingErrorMessage(503, "Billing is not configured."), "Billing is not configured.");
});

test("status notes and period line", () => {
  assert.equal(lib.subscriptionStatusNote("past_due"), "Payment past due");
  assert.equal(lib.subscriptionStatusNote("active"), null);
  assert.equal(lib.subscriptionStatusNote("free"), null);
  assert.equal(lib.subscriptionStatusNote(undefined), null);
  const format = (value) => (value === "bad" ? "" : "Jan 1, 2027");
  assert.equal(lib.periodLine({ currentPeriodEnd: "2027-01-01T00:00:00Z" }, format), "Renews on Jan 1, 2027");
  assert.equal(lib.periodLine({ currentPeriodEnd: "2027-01-01T00:00:00Z", cancelAtPeriodEnd: true }, format), "Cancels on Jan 1, 2027");
  assert.equal(lib.periodLine({ currentPeriodEnd: "bad" }, format), null);
  assert.equal(lib.periodLine({}, format), null);
  assert.equal(lib.periodLine(null, format), null);
});

test("company billing org: only a known non-personal primary org", () => {
  const orgs = [
    { id: "AAAA-1", name: "Rivers", isPersonal: true },
    { id: "BBBB-2", name: "Northwind Builders", isPersonal: false },
    { id: "CCCC-3", name: "Unknown kind" },
  ];
  assert.deepEqual(lib.companyBillingOrg("bbbb-2", orgs), orgs[1]);
  assert.equal(lib.companyBillingOrg("AAAA-1", orgs), null);
  assert.equal(lib.companyBillingOrg("CCCC-3", orgs), null);
  assert.equal(lib.companyBillingOrg("DDDD-4", orgs), null);
  assert.equal(lib.companyBillingOrg(undefined, orgs), null);
  assert.equal(
    lib.personalPlanNote("Northwind Builders"),
    "Plans here bill to Northwind Builders. Pro is a personal plan, so switch to personal billing to subscribe to it.",
  );
});
