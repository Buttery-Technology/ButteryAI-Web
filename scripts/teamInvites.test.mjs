import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { afterEach, test } from "node:test";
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
const invites = await import(await transpile("../src/lib/teamInvites.ts"));
const { createBroadcaster } = await import(await transpile("../src/lib/broadcaster.ts"));
const { requestOrg } = await import(await transpile("../src/lib/orgRequest.ts", { "./teamAccess": await transpile("../src/lib/teamAccess.ts") }));

const originalFetch = globalThis.fetch;
const stub = (handler) => {
  globalThis.fetch = async (url, options) => handler(url, options);
};
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
afterEach(() => {
  globalThis.fetch = originalFetch;
});

const NOW = Date.parse("2026-12-29T12:00:00Z");
const invite = (id, role, expiresAt) => ({ id, organizationID: `org-${id}`, organizationName: `Org ${id}`, email: "a@b.co", role, expiresAt });
const fail = (status, kind, extra = {}) => ({ ok: false, status, kind, message: "m", ...extra });
const REQ = { url: "https://example.test/api/team/invitations", options: { method: "GET", credentials: "include" } };

test("inbox state maps the server's status codes", () => {
  assert.equal(invites.inviteInboxState({ ok: true, status: 200, data: { invitations: [] } }), "loaded");
  assert.equal(invites.inviteInboxState(fail(401, "unauthenticated")), "signed-out");
  assert.equal(invites.inviteInboxState(fail(403, "forbidden")), "needs-verification");
  assert.equal(invites.inviteInboxState(fail(403, "enterprise-required")), "needs-verification");
  assert.equal(invites.inviteInboxState(fail(404, "feature-off")), "feature-off");
  assert.equal(invites.inviteInboxState(fail(500, "server")), "unavailable");
  assert.equal(invites.inviteInboxState(fail(0, "network")), "unavailable");
  assert.equal(invites.inviteInboxState(fail(200, "bad-response")), "unavailable");
});

test("a 404 on the inbox is feature-off only with the invitations context", async () => {
  stub(() => json(404, {}));
  assert.equal((await requestOrg(REQ, { context: "invitations" })).kind, "feature-off");
  assert.equal((await requestOrg(REQ)).kind, "not-found");
});

test("inbox messages cover only the error states", () => {
  assert.equal(invites.inboxMessage("loaded"), null);
  assert.equal(invites.inboxMessage("loading"), null);
  assert.equal(invites.inboxMessage("feature-off"), null);
  assert.equal(invites.inboxMessage("needs-verification"), invites.INVITE_COPY.needsVerification);
  assert.equal(invites.inboxMessage("signed-out"), invites.INVITE_COPY.signedOut);
  assert.equal(invites.inboxMessage("unavailable"), invites.INVITE_COPY.unavailable);
});

test("visible invitations drop owner, expired and unparseable rows and sort by expiry", () => {
  const list = [
    invite("late", "member", "2027-01-10T00:00:00Z"),
    invite("owner", "owner", "2027-01-05T00:00:00Z"),
    invite("expired", "viewer", "2026-12-28T00:00:00Z"),
    invite("bad", "admin", "not a date"),
    invite("soon", "admin", "2026-12-30T00:00:00Z"),
  ];
  assert.deepEqual(invites.visibleInvitations(list, NOW).map((i) => i.id), ["soon", "late"]);
  assert.deepEqual(invites.visibleInvitations(undefined, NOW), []);
  assert.deepEqual(invites.visibleInvitations([], NOW), []);
  const input = [invite("b", "member", "2027-01-02T00:00:00Z"), invite("a", "member", "2027-01-01T00:00:00Z")];
  invites.visibleInvitations(input, NOW);
  assert.deepEqual(input.map((i) => i.id), ["b", "a"]);
});

test("role summaries match the Mac app and are empty for custom roles", () => {
  assert.equal(invites.roleSummary("viewer"), "Read shared nodes, knowledge and workflows. No chat or editing by default.");
  assert.equal(invites.roleSummary("member"), "Chat and work with shared nodes, knowledge and workflows.");
  assert.equal(invites.roleSummary("admin"), "Manage teammates and shared resources. Billing stays with the owner.");
  assert.equal(invites.roleSummary("owner"), "Manage the organization and billing.");
  assert.equal(invites.roleSummary("reviewer"), "");
});

test("unknown outcomes are network loss, bad bodies, 408, 429 and 5xx", () => {
  for (const status of [0, 408, 429, 500, 502, 503]) assert.equal(invites.isUnknownOutcome(fail(status, "x")), true, String(status));
  assert.equal(invites.isUnknownOutcome(fail(200, "bad-response")), true);
  for (const status of [400, 401, 403, 404, 409, 415]) assert.equal(invites.isUnknownOutcome(fail(status, "x")), false, String(status));
  assert.equal(invites.isUnknownOutcome({ ok: true, status: 200, data: {} }), false);
});

test("accept reconciliation: still listed, joined, gone or unknown", () => {
  assert.equal(invites.reconcileAccept(null, true), "unknown");
  assert.equal(invites.reconcileAccept(null, null), "unknown");
  assert.equal(invites.reconcileAccept(true, true), "not-confirmed");
  assert.equal(invites.reconcileAccept(true, null), "not-confirmed");
  assert.equal(invites.reconcileAccept(false, null), "unknown");
  assert.equal(invites.reconcileAccept(false, true), "joined");
  assert.equal(invites.reconcileAccept(false, false), "gone");
});

test("reconcile failure messages", () => {
  assert.equal(invites.reconcileFailureMessage("not-confirmed"), invites.INVITE_COPY.acceptNotConfirmed);
  assert.equal(invites.reconcileFailureMessage("gone"), invites.INVITE_COPY.gone);
  assert.equal(invites.reconcileFailureMessage("unknown"), invites.INVITE_COPY.acceptUnconfirmed);
});

test("failure messages: seat limit passes through, 401, 404, 409 on accept only", () => {
  const seat = fail(403, "tier-limit", { code: "TIER_LIMIT_EXCEEDED", message: "All 5 seats are in use. Add seats before adding a member." });
  assert.equal(invites.inviteFailureMessage("accept", seat), "All 5 seats are in use. Add seats before adding a member.");
  assert.equal(invites.inviteFailureMessage("accept", fail(401, "unauthenticated")), invites.INVITE_COPY.sessionExpired);
  assert.equal(invites.inviteFailureMessage("decline", fail(401, "unauthenticated")), invites.INVITE_COPY.sessionExpired);
  assert.equal(invites.inviteFailureMessage("accept", fail(404, "not-found")), invites.INVITE_COPY.gone);
  assert.equal(invites.inviteFailureMessage("decline", fail(404, "not-found")), invites.INVITE_COPY.gone);
  assert.equal(invites.inviteFailureMessage("accept", fail(409, "conflict")), invites.INVITE_COPY.alreadyMember);
  assert.equal(invites.inviteFailureMessage("decline", fail(409, "conflict")), invites.INVITE_COPY.replyFailed);
  assert.equal(invites.inviteFailureMessage("accept", fail(403, "forbidden")), invites.INVITE_COPY.replyFailed);
  assert.equal(invites.inviteFailureMessage("accept", fail(415, "invalid")), invites.INVITE_COPY.replyFailed);
});

test("section view hides, loads, lists or shows the inbox message", () => {
  const view = invites.inviteSectionView;
  assert.equal(view("feature-off", 0, false, false), "hidden");
  assert.equal(view("feature-off", 0, true, true), "hidden");
  assert.equal(view("loading", 0, false, false), "loading");
  assert.equal(view("loading", 0, true, false), "hidden");
  assert.equal(view("loaded", 0, false, false), "hidden");
  assert.equal(view("loaded", 0, true, false), "hidden");
  assert.equal(view("loaded", 2, false, false), "list");
  assert.equal(view("loaded", 2, true, false), "list");
  assert.equal(view("loaded", 0, true, true), "list");
  for (const state of ["needs-verification", "signed-out", "unavailable"]) {
    assert.equal(view(state, 0, false, false), "message", state);
    assert.equal(view(state, 0, true, false), "hidden", state);
  }
});

test("banner and confirm copy", () => {
  assert.equal(invites.invitationBannerText(1), "You have 1 team invitation.");
  assert.equal(invites.invitationBannerText(3), "You have 3 team invitations.");
  assert.equal(invites.joinConfirmMessage("Acme"), "This uses a seat and switches your active Workspace to Acme.");
  assert.equal(invites.declinedMessage("Acme"), "Declined the invitation to Acme.");
  assert.ok(invites.joinedMessage("Acme", "Member").startsWith("Joined Acme as Member."));
});

test("broadcaster publishes to every subscriber until unsubscribed", () => {
  const bus = createBroadcaster();
  const a = [];
  const b = [];
  const offA = bus.subscribe((value) => a.push(value));
  bus.subscribe((value) => b.push(value));
  bus.publish(1);
  offA();
  bus.publish(2);
  assert.deepEqual(a, [1]);
  assert.deepEqual(b, [1, 2]);
});

test("broadcaster tolerates a listener unsubscribing during publish", () => {
  const bus = createBroadcaster();
  const seen = [];
  const off = bus.subscribe(() => off());
  bus.subscribe((value) => seen.push(value));
  bus.publish("x");
  bus.publish("y");
  assert.deepEqual(seen, ["x", "y"]);
});
