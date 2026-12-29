import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const load = async (path) => {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
};

const lib = await load("../src/lib/dashboardAccess.ts");

test("absent permissions mean a personal owner and allow everything", () => {
  assert.equal(lib.orgCan(undefined, "knowledge.delete"), true);
  assert.equal(lib.orgCan([], "knowledge.delete"), false);
  assert.equal(lib.orgCan(["knowledge.create"], "knowledge.create"), true);
});

test("error lookup is for owners and admins only", () => {
  assert.equal(lib.isOwnerOrAdmin("owner"), true);
  assert.equal(lib.isOwnerOrAdmin("admin"), true);
  assert.equal(lib.isOwnerOrAdmin("member"), false);
  assert.equal(lib.isOwnerOrAdmin("viewer"), false);
  assert.equal(lib.isOwnerOrAdmin(undefined), true);
});

test("governance tabs follow permissions, org kind and role", () => {
  const admin = ["governance.approve", "knowledge.approve"];
  assert.deepEqual(lib.governanceTabs({ permissions: admin, role: "admin", hasPrimaryOrg: true, isPersonalOrg: false }), ["approvals", "reviews", "errors"]);
  assert.deepEqual(lib.governanceTabs({ permissions: admin, role: "admin", hasPrimaryOrg: true, isPersonalOrg: true }), ["approvals", "errors"]);
  assert.deepEqual(lib.governanceTabs({ permissions: admin, role: "admin", hasPrimaryOrg: true, isPersonalOrg: undefined }), ["approvals", "errors"]);
  assert.deepEqual(lib.governanceTabs({ permissions: ["knowledge.approve"], role: "member", hasPrimaryOrg: true, isPersonalOrg: false }), ["reviews"]);
  assert.deepEqual(lib.governanceTabs({ permissions: [], role: "viewer", hasPrimaryOrg: true, isPersonalOrg: false }), []);
  assert.deepEqual(lib.governanceTabs({ permissions: admin, role: "owner", hasPrimaryOrg: false, isPersonalOrg: false }), ["approvals", "errors"]);
  assert.deepEqual(lib.governanceTabs({ permissions: undefined, role: undefined, hasPrimaryOrg: false, isPersonalOrg: undefined }), ["errors"]);
});

test("canApprove needs an explicit approver permission", () => {
  assert.equal(lib.canApprove(undefined), false);
  assert.equal(lib.canApprove([]), false);
  assert.equal(lib.canApprove(["knowledge.view"]), false);
  assert.equal(lib.canApprove(["governance.approve"]), true);
  assert.equal(lib.canApprove(["knowledge.approve"]), true);
});
