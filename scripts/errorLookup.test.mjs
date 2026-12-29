import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const load = async (path) => {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
};

const lib = await load("../src/lib/errorLookup.ts");

const REF = "E-7K3Q-9XDM";
const detail = { reference: REF, kind: "provider", code: "x", queryId: "q", requester: { isLocalUser: false }, source: {}, maskedText: "t", maskedTextTruncated: false };

test("a 200 is found only when status and reference match", () => {
  assert.equal(lib.interpretAttempt({ status: 200, body: { status: "found", detail } }, REF).kind, "found");
  assert.equal(lib.interpretAttempt({ status: 200, body: { status: "found", detail: { ...detail, reference: "E-AAAA-AAAA" } } }, REF).kind, "unavailable");
  assert.equal(lib.interpretAttempt({ status: 200, body: { status: "not_found" } }, REF).kind, "unavailable");
  assert.equal(lib.interpretAttempt({ status: 200, body: undefined }, REF).kind, "unavailable");
});

test("403 is forbidden; 404 is not found only with the server's own body", () => {
  assert.equal(lib.interpretAttempt({ status: 403, body: { status: "forbidden" } }, REF).kind, "forbidden");
  assert.equal(lib.interpretAttempt({ status: 404, body: { status: "not_found" } }, REF).kind, "notFound");
  assert.equal(lib.interpretAttempt({ status: 404, body: undefined }, REF).kind, "unavailable");
  assert.equal(lib.interpretAttempt({ status: 503, body: { error: { message: "x" } } }, REF).kind, "unavailable");
  assert.equal(lib.interpretAttempt({ status: 0, body: undefined }, REF).kind, "unavailable");
});

test("the best outcome wins: found, then unavailable, forbidden, not found", () => {
  const order = ["notFound", "forbidden", "unavailable"].map((kind) => ({ kind }));
  let best = order[0];
  for (const next of order) best = lib.betterOutcome(best, next);
  assert.equal(best.kind, "unavailable");
  assert.equal(lib.betterOutcome({ kind: "forbidden" }, { kind: "notFound" }).kind, "forbidden");
  assert.equal(lib.betterOutcome({ kind: "unavailable" }, { kind: "found", detail }).kind, "found");
});

test("run-by label", () => {
  assert.equal(lib.runByLabel({ isLocalUser: true, userId: "u" }), "This Mac's user");
  assert.equal(lib.runByLabel({ isLocalUser: false, userId: "u", externalUserId: "e" }), "u");
  assert.equal(lib.runByLabel({ isLocalUser: false, externalUserId: "e" }), "e");
  assert.equal(lib.runByLabel({ isLocalUser: false }), "Unknown");
});

test("source label joins what is present", () => {
  assert.equal(lib.errorSourceLabel({ provider: "anthropic", model: "claude" }), "anthropic · claude");
  assert.equal(lib.errorSourceLabel({ toolName: "shell", nodeName: "n" }), "shell · n");
  assert.equal(lib.errorSourceLabel({}), "");
});

test("when and day formatting tolerate ISO strings, numbers and junk", () => {
  assert.notEqual(lib.formatErrorWhen("2026-12-29T09:00:00.000Z"), "");
  assert.notEqual(lib.formatErrorWhen(1788000000000), "");
  assert.equal(lib.formatErrorWhen("nope"), "");
  assert.equal(lib.formatErrorWhen(undefined), "");
  assert.notEqual(lib.formatErrorDay("2027-01-28T09:00:00.000Z"), "");
});
