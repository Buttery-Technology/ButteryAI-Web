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

const lib = await import(await transpile("../src/lib/workspaceManage.ts", { "./teamAccess": await transpile("../src/lib/teamAccess.ts") }));

const ws = (clusterID, extra = {}) => ({ clusterID, name: clusterID, nodes: [], ...extra });

test("finds the requested workspace, then the user's, then the first", () => {
  const list = [ws("AAA"), ws("bbb")];
  assert.equal(lib.findWorkspace(list, "aaa", undefined)?.clusterID, "AAA");
  assert.equal(lib.findWorkspace(list, "missing", "AAA"), null);
  assert.equal(lib.findWorkspace(list, undefined, "BBB")?.clusterID, "bbb");
  assert.equal(lib.findWorkspace(list, undefined, "zzz")?.clusterID, "AAA");
  assert.equal(lib.findWorkspace([], undefined, undefined), null);
});

test("permissions parse from an object, pairs, or a flat alternating array", () => {
  assert.deepEqual(lib.parseClusterPermissions({ cluster: "readOnly", node: "admin" }), { cluster: "readOnly", node: "admin" });
  assert.deepEqual(lib.parseClusterPermissions(["cluster", "readOnly", "node", "readWrite"]), { cluster: "readOnly", node: "readWrite" });
  assert.deepEqual(lib.parseClusterPermissions([["cluster", "admin"]]), { cluster: "admin" });
  assert.deepEqual(lib.parseClusterPermissions(["cluster"]), {});
  assert.deepEqual(lib.parseClusterPermissions(null), {});
  assert.deepEqual(lib.parseClusterPermissions("x"), {});
  assert.deepEqual(lib.parseClusterPermissions({ cluster: 3 }), {});
});

test("read-only view hides every control", () => {
  assert.equal(lib.isReadOnlyView(["cluster", "readOnly"]), true);
  assert.equal(lib.isReadOnlyView({ cluster: "none" }), true);
  assert.equal(lib.isReadOnlyView({ cluster: "admin" }), false);
  assert.equal(lib.isReadOnlyView(undefined), false);
  const caps = lib.workspaceCaps({ permissions: ["cluster", "readOnly"], memberRole: "admin", orgScoped: false, orgPermissions: [] });
  assert.deepEqual(caps, { readOnly: true, canRename: false, canManageMembers: false, canDelete: false });
});

test("capabilities follow member role", () => {
  const base = { permissions: undefined, orgScoped: false, orgPermissions: [] };
  assert.deepEqual(lib.workspaceCaps({ ...base, memberRole: "admin" }), { readOnly: false, canRename: true, canManageMembers: true, canDelete: true });
  assert.deepEqual(lib.workspaceCaps({ ...base, memberRole: "editor" }), { readOnly: false, canRename: true, canManageMembers: false, canDelete: false });
  assert.deepEqual(lib.workspaceCaps({ ...base, memberRole: "basic" }), { readOnly: false, canRename: false, canManageMembers: false, canDelete: false });
  assert.deepEqual(lib.workspaceCaps({ ...base, memberRole: null }), { readOnly: false, canRename: false, canManageMembers: false, canDelete: false });
});

test("org-owned workspaces also need the org permission", () => {
  const input = { permissions: undefined, memberRole: "admin", orgScoped: true };
  assert.deepEqual(lib.workspaceCaps({ ...input, orgPermissions: ["node.edit"] }), { readOnly: false, canRename: true, canManageMembers: false, canDelete: false });
  assert.deepEqual(
    lib.workspaceCaps({ ...input, orgPermissions: ["node.edit", "members.manage", "node.delete"] }),
    { readOnly: false, canRename: true, canManageMembers: true, canDelete: true },
  );
  assert.equal(lib.isOrgScoped({ organizationID: "ORG" }, "org", ["node.edit"]), true);
  assert.equal(lib.isOrgScoped({ organizationID: "ORG" }, "other", ["node.edit"]), false);
  assert.equal(lib.isOrgScoped({ organizationID: "ORG" }, "org", []), false);
  assert.equal(lib.isOrgScoped({}, "org", ["x"]), false);
  assert.equal(lib.canCreateWorkspaces([]), true);
  assert.equal(lib.canCreateWorkspaces(["node.create"]), true);
  assert.equal(lib.canCreateWorkspaces(["node.view"]), false);
});

test("invite state and usage text", () => {
  const now = new Date("2026-12-29T12:00:00Z");
  assert.equal(lib.inviteState({ useCount: 0 }, now), "active");
  assert.equal(lib.inviteState({ useCount: 0, revokedAt: "2026-12-01T00:00:00Z" }, now), "revoked");
  assert.equal(lib.inviteState({ useCount: 0, expiresAt: "2026-12-29T11:00:00Z" }, now), "expired");
  assert.equal(lib.inviteState({ useCount: 0, expiresAt: "2026-12-30T11:00:00Z" }, now), "active");
  assert.equal(lib.inviteState({ useCount: 2, maxUses: 2 }, now), "used up");
  assert.equal(lib.inviteUses({ useCount: 1 }), "1 use");
  assert.equal(lib.inviteUses({ useCount: 3 }), "3 uses");
  assert.equal(lib.inviteUses({ useCount: 1, maxUses: 5 }), "1 of 5 uses");
});

test("invite body sends only valid optional numbers", () => {
  assert.deepEqual(lib.inviteBody("basic", "", ""), { ok: true, body: { role: "basic" } });
  assert.deepEqual(lib.inviteBody("editor", " 5 ", "24"), { ok: true, body: { role: "editor", maxUses: 5, expiresInHours: 24 } });
  assert.equal(lib.inviteBody("basic", "0", "").ok, false);
  assert.equal(lib.inviteBody("basic", "1.5", "").ok, false);
  assert.equal(lib.inviteBody("basic", "", "-3").ok, false);
  assert.equal(lib.inviteBody("basic", "abc", "").ok, false);
});

test("labels and small helpers", () => {
  assert.deepEqual(lib.CLUSTER_ROLES.map(lib.roleOptionLabel), ["None", "Basic", "Editor", "Admin"]);
  assert.equal(lib.nodeSummary({ nodes: [] }), "No nodes");
  assert.equal(lib.nodeSummary({ nodes: [{ id: "1", name: "a", isOnline: true }, { id: "2", name: "b" }] }), "2 nodes · 1/2 online");
  assert.equal(lib.nodeSummary({ nodes: [{ id: "1", name: "a", isOnline: true }] }), "1 node · 1/1 online");
  assert.equal(lib.modeLabel("hybrid"), "Hybrid");
  assert.equal(lib.canRenameTo("A", " A "), false);
  assert.equal(lib.canRenameTo("A", "B"), true);
  assert.equal(lib.canRenameTo("A", "  "), false);
  assert.equal(lib.canJoinWorkspace(" ", false), false);
  assert.equal(lib.canJoinWorkspace("ABCD2345", true), false);
  assert.equal(lib.canJoinWorkspace("ABCD2345", false), true);
  assert.equal(lib.isClusterRole("admin"), true);
  assert.equal(lib.isClusterRole("owner"), false);
});
