import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const load = async (path) => {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
};

const {
  SHARE_STALE_TEXT,
  SHARE_WITHDRAWN_TEXT,
  canDecideShare,
  isShareReview,
  isStaleRevision,
  outdatedShareKey,
  shareDecisionBody,
  shareKindLabel,
  shareNotice,
  sizeLabel,
} = await load("../src/lib/shareReview.ts");

const row = (revision = 3, state = "open") => ({ id: "r1", kind: "share", state, revision });
const ready = (revision = 3) => ({ status: "ready", content: { reviewID: "r1", revision, proposed: { name: "n", description: "d", text: "t" } } });

test("shareDecisionCarriesRevision", () => {
  assert.deepEqual(shareDecisionBody("approve", 3), { decision: "approve", revision: 3 });
  assert.deepEqual(shareDecisionBody("reject", 7), { decision: "reject", revision: 7 });
});

test("approveDisabledUntilLoaded", () => {
  assert.equal(canDecideShare(row(), { status: "idle" }), false);
  assert.equal(canDecideShare(row(), { status: "loading" }), false);
  assert.equal(canDecideShare(row(), ready()), true);
});

test("contentFailureBlocksDecision", () => {
  assert.equal(canDecideShare(row(), { status: "failed", message: "x" }), false);
});

test("revisionMismatchBlocksDecision", () => {
  assert.equal(canDecideShare(row(4), ready(3)), false);
});

test("withdrawnIsNotDecidable", () => {
  assert.equal(canDecideShare(row(3, "withdrawn"), ready()), false);
});

test("staleRevisionReloads", () => {
  assert.equal(isStaleRevision({ ok: false, status: 409, code: "STALE_REVISION" }), true);
  assert.equal(isStaleRevision({ ok: false, status: 409, message: "This review was already decided." }), false);
  assert.equal(isStaleRevision({ ok: false, status: 400, code: "STALE_REVISION" }), false);
});

test("a revision mismatch is reloaded once per revision pair, then decidable when they match", () => {
  const older = outdatedShareKey(row(4), ready(3));
  assert.equal(typeof older, "string");
  assert.equal(outdatedShareKey(row(4), ready(3)), older);
  assert.equal(typeof outdatedShareKey(row(3), ready(4)), "string");
  assert.notEqual(outdatedShareKey(row(5), ready(4)), older);
  assert.equal(outdatedShareKey(row(4), ready(4)), null);
  assert.equal(outdatedShareKey(row(4), { status: "loading" }), null);
  assert.equal(outdatedShareKey(row(4), { status: "failed", message: "x" }), null);
  assert.equal(outdatedShareKey(row(4, "withdrawn"), ready(3)), null);
  assert.equal(canDecideShare(row(4), ready(4)), true);
});

test("the stale notice wins over an older save error", () => {
  const saveError = "Couldn't save your decision. Try again.";
  assert.equal(shareNotice(true, saveError), SHARE_STALE_TEXT);
  assert.equal(shareNotice(true), SHARE_STALE_TEXT);
  assert.equal(shareNotice(false, saveError), saveError);
  assert.equal(shareNotice(false), undefined);
});

test("sizeLabel", () => {
  assert.equal(sizeLabel(512), "<1 KB");
  assert.equal(sizeLabel(12_288), "12 KB");
  assert.equal(sizeLabel(4_000_000), "3.8 MB");
  assert.equal(sizeLabel(1_048_575), "1.0 MB");
});

test("kindLabels", () => {
  assert.equal(shareKindLabel("share"), "New share");
  assert.equal(shareKindLabel("update"), "Share update");
  assert.equal(isShareReview({ kind: "share" }), true);
  assert.equal(isShareReview({ kind: "update" }), true);
  assert.equal(isShareReview({ kind: "dispute" }), false);
  assert.equal(isShareReview({ kind: "newFact" }), false);
});

test("copy", () => {
  assert.equal(SHARE_STALE_TEXT, "This share changed. Reopen it to review the latest version.");
  assert.equal(SHARE_WITHDRAWN_TEXT, "The sharer withdrew this.");
});

const moduleURL = (source) => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const transpile = async (path) =>
  ts.transpileModule(await readFile(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText;

test("review list asks for shares and the share route is read with the session", async () => {
  const teamAccessURL = moduleURL(await transpile("../src/lib/teamAccess.ts"));
  const source = (await transpile("../src/api.ts"))
    .replaceAll("import.meta.env.VITE_API_URL", "undefined")
    .replaceAll('"./lib/teamAccess"', `"${teamAccessURL}"`);
  const api = await import(moduleURL(source));

  assert.equal(api.LIST_KNOWLEDGE_REVIEWS("open").url, "/api/knowledge-reviews?state=open&limit=50&includeShares=true");
  assert.equal(api.LIST_KNOWLEDGE_REVIEWS("open", "c1").url, "/api/knowledge-reviews?state=open&limit=50&cursor=c1&includeShares=true");
  const share = api.GET_KNOWLEDGE_REVIEW_SHARE("a/b");
  assert.equal(share.url, "/api/knowledge-reviews/a%2Fb/share");
  assert.equal(share.options.method, "GET");
  assert.equal(share.options.credentials, "include");
});
