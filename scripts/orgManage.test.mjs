import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const load = async (path) => {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
};

const lib = await load("../src/lib/orgManage.ts");

test("access labels and member counts", () => {
  assert.deepEqual(
    lib.ORG_ACCESS_OPTIONS.map((option) => option.label),
    ["Open", "Public", "Restricted", "Private"],
  );
  assert.equal(lib.accessLabel("restricted"), "Restricted");
  assert.equal(lib.accessLabel("custom"), "Custom");
  assert.equal(lib.accessLabel(undefined), "");
  assert.equal(lib.normalizeAccess(undefined), "restricted");
  assert.equal(lib.normalizeAccess("weird"), "restricted");
  assert.equal(lib.normalizeAccess("open"), "open");
  assert.equal(lib.memberCountLabel(1), "1 member");
  assert.equal(lib.memberCountLabel(3), "3 members");
  assert.equal(lib.memberCountLabel(undefined), "0 members");
});

test("create validation trims the name", () => {
  assert.equal(lib.canCreateOrg("   "), false);
  assert.equal(lib.canCreateOrg(" Acme "), true);
  assert.deepEqual(lib.createOrgBody(" Acme ", "private"), { name: "Acme", access: "private" });
});

test("update sends only changed fields", () => {
  const org = { name: "Acme", access: "private" };
  assert.deepEqual(lib.orgChanges(org, "Acme", "private"), {});
  assert.deepEqual(lib.orgChanges(org, " Acme Inc ", "private"), { name: "Acme Inc" });
  assert.deepEqual(lib.orgChanges(org, "Acme", "open"), { access: "open" });
  assert.deepEqual(lib.orgChanges(org, "New", "open"), { name: "New", access: "open" });
  assert.equal(lib.canSaveOrg(org, "Acme", "private"), false);
  assert.equal(lib.canSaveOrg(org, "", "private"), false);
  assert.equal(lib.canSaveOrg(org, "New", "private"), true);
  assert.equal(lib.canSaveOrg({ name: "Acme" }, "Acme", "restricted"), false);
});

test("role gates", () => {
  assert.equal(lib.canEditOrg("owner"), true);
  assert.equal(lib.canEditOrg("admin"), true);
  assert.equal(lib.canEditOrg("member"), false);
  assert.equal(lib.canEditOrg(""), false);
  assert.equal(lib.isOrgOwner("owner"), true);
  assert.equal(lib.isOrgOwner("admin"), false);
});

test("transfer candidates exclude owners and self", () => {
  const members = [
    { id: "1", name: "A", email: "a@x.com", role: "owner" },
    { id: "2", name: "B", email: "b@x.com", role: "admin" },
    { id: "3", name: "C", email: "c@x.com", role: "member" },
  ];
  assert.deepEqual(
    lib.transferCandidates(members, "1").map((member) => member.id),
    ["2", "3"],
  );
  assert.deepEqual(
    lib.transferCandidates(members, "2").map((member) => member.id),
    ["3"],
  );
  assert.equal(lib.transferPrompt("Acme"), "Pick the member who should become the new owner of Acme. You'll be demoted to admin in the same step.");
  assert.equal(lib.deleteTitle("Acme"), "Delete Acme?");
});
