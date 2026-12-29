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
const teamAccessURL = await transpile("../src/lib/teamAccess.ts");
const access = await import(teamAccessURL);

const loadApi = async () => {
  const marker = "import.meta.env.VITE_API_URL";
  let { outputText } = ts.transpileModule(await readFile(new URL("../src/api.ts", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  });
  assert.ok(outputText.includes(marker), "api.ts reads VITE_API_URL");
  outputText = outputText.replaceAll(marker, "undefined");
  assert.ok(outputText.includes('"./lib/teamAccess"'), "api.ts imports ./lib/teamAccess");
  outputText = outputText.replaceAll('"./lib/teamAccess"', `"${teamAccessURL}"`);
  return import(moduleURL(outputText));
};
const api = await loadApi();

const ORG = "11111111-1111-4111-8111-111111111111";
const USER = "22222222-2222-4222-8222-222222222222";
const GRANT = "33333333-3333-4333-8333-333333333333";

test("lists the 26 org permissions with unique keys, labels and known categories", () => {
  assert.equal(access.ORG_PERMISSIONS.length, 26);
  assert.equal(new Set(access.ORG_PERMISSIONS.map((p) => p.key)).size, 26);
  for (const p of access.ORG_PERMISSIONS) {
    assert.ok(p.label.length > 0, p.key);
    assert.ok(access.PERMISSION_CATEGORIES.includes(p.category), `${p.key} category ${p.category}`);
  }
});

test("built-in role matrix sizes match the server", () => {
  assert.equal(access.BUILT_IN_ROLES.owner.length, 26);
  assert.equal(access.BUILT_IN_ROLES.admin.length, 24);
  assert.equal(access.BUILT_IN_ROLES.member.length, 15);
  assert.equal(access.BUILT_IN_ROLES.viewer.length, 5);
  assert.deepEqual(
    access.BUILT_IN_ROLES.owner.filter((k) => !access.BUILT_IN_ROLES.admin.includes(k)).sort(),
    ["billing.manage", "org.manage"],
  );
  assert.ok(access.BUILT_IN_ROLES.member.includes("chat"));
  assert.ok(!access.BUILT_IN_ROLES.member.includes("node.delete"));
  assert.ok(!access.BUILT_IN_ROLES.member.includes("members.manage"));
  assert.deepEqual(
    [...access.BUILT_IN_ROLES.viewer].sort(),
    ["audit.view", "knowledge.view", "node.view", "skill.view", "workflow.view"],
  );
  for (const role of access.BUILT_IN_ROLE_ORDER) {
    for (const key of access.BUILT_IN_ROLES[role]) assert.notEqual(access.permissionCategory(key), "Other", key);
  }
});

test("unknown permission keys fall back to the raw string", () => {
  assert.equal(access.permissionLabel("node.view"), "View nodes");
  assert.equal(access.permissionLabel("future.thing"), "future.thing");
  assert.equal(access.permissionCategory("future.thing"), "Other");
  assert.equal(access.roleLabel("admin"), "Admin");
  assert.equal(access.roleLabel("auditor"), "auditor");
  const groups = access.groupPermissions(["node.view", "future.thing", "chat"]);
  assert.deepEqual(groups.map((g) => g.category), ["Nodes", "Chat", "Other"]);
  assert.deepEqual(groups[2].permissions, [{ key: "future.thing", label: "future.thing" }]);
});

test("role editor offers the caller's permissions minus org.manage and billing.manage", () => {
  const owner = access.editorPermissionKeys(access.BUILT_IN_ROLES.owner);
  assert.equal(owner.length, 24);
  assert.ok(!owner.includes("org.manage") && !owner.includes("billing.manage"));
  const custom = access.editorPermissionKeys(["node.view", "chat", "roles.manage", "org.manage", "billing.manage"]);
  assert.deepEqual(custom, ["node.view", "chat", "roles.manage"]);
  assert.deepEqual(access.editorPermissionKeys([]), []);
  assert.deepEqual(access.editorPermissionKeys(["future.thing"]), ["future.thing"]);
});

test("effective grants per resource type", () => {
  assert.deepEqual(access.EFFECTIVE_GRANTS.node, ["node.view", "node.interact", "node.edit", "node.delete"]);
  assert.deepEqual(access.EFFECTIVE_GRANTS.skill, ["skill.edit", "skill.delete"]);
  assert.deepEqual(access.EFFECTIVE_GRANTS.knowledge, ["knowledge.view"]);
  assert.deepEqual(access.EFFECTIVE_GRANTS.workflow, ["workflow.view"]);
});

test("grant choices mark what the member's role already includes", () => {
  const viewer = access.memberBaseline({ role: "viewer" }, []);
  assert.deepEqual(
    access.grantChoices("node", viewer).map((c) => [c.key, c.included]),
    [["node.view", true], ["node.interact", false], ["node.edit", false], ["node.delete", false]],
  );
  const member = access.memberBaseline({ role: "member" }, []);
  assert.deepEqual(access.grantChoices("skill", member).map((c) => c.included), [true, false]);
  const admin = access.memberBaseline({ role: "admin" }, []);
  assert.ok(access.grantChoices("node", admin).every((c) => c.included));
});

test("interact with nodes needs Use chat in the member's baseline", () => {
  const reasons = (baseline) => access.grantChoices("node", baseline).map((c) => [c.key, c.blockedReason]);
  const viewer = access.memberBaseline({ role: "viewer" }, []);
  assert.deepEqual(reasons(viewer), [
    ["node.view", null],
    ["node.interact", "Needs Use chat"],
    ["node.edit", null],
    ["node.delete", null],
  ]);
  const member = access.memberBaseline({ role: "member" }, []);
  assert.ok(access.grantChoices("node", member).every((c) => c.blockedReason === null));
  const noChat = access.memberBaseline({ role: "member", customRoleID: "r1" }, [{ id: "r1", permissions: ["node.view", "node.interact"] }]);
  assert.equal(access.grantChoices("node", noChat).find((c) => c.key === "node.interact").blockedReason, "Needs Use chat");
  const withChat = access.memberBaseline({ role: "viewer", customRoleID: "r2" }, [{ id: "r2", permissions: ["node.view", "chat"] }]);
  assert.equal(access.grantChoices("node", withChat).find((c) => c.key === "node.interact").blockedReason, null);
  assert.ok(access.grantChoices("skill", viewer).every((c) => c.blockedReason === null));
});

test("member baseline prefers server permissions, then the custom role, then the built-in role", () => {
  const roles = [{ id: "r1", permissions: ["node.delete"] }];
  assert.deepEqual([...access.memberBaseline({ role: "member", permissions: ["chat"] }, roles)], ["chat"]);
  assert.deepEqual([...access.memberBaseline({ role: "member", customRoleID: "r1" }, roles)], ["node.delete"]);
  assert.equal(access.memberBaseline({ role: "admin", customRoleID: "r1" }, roles).size, 24);
  assert.equal(access.memberBaseline({ role: "member", customRoleID: "missing" }, roles).size, 15);
  assert.equal(access.memberBaseline({ role: "mystery" }, roles).size, 0);
});

test("rank rules for editing members and assigning roles", () => {
  assert.deepEqual(access.assignableRoles("owner"), ["admin", "member", "viewer"]);
  assert.deepEqual(access.assignableRoles("admin"), ["member", "viewer"]);
  assert.deepEqual(access.assignableRoles("member"), ["member", "viewer"]);
  assert.equal(access.canEditMember("owner", "admin", false), true);
  assert.equal(access.canEditMember("admin", "admin", false), false);
  assert.equal(access.canEditMember("admin", "member", false), true);
  assert.equal(access.canEditMember("owner", "owner", false), false);
  assert.equal(access.canEditMember("owner", "member", true), false);
  assert.equal(access.canAssignCustomRole("owner", [], ["org.manage"]), true);
  assert.equal(access.canAssignCustomRole("admin", ["node.view", "chat"], ["chat"]), true);
  assert.equal(access.canAssignCustomRole("admin", ["node.view"], ["chat"]), false);
  assert.equal(access.can(["members.manage"], "members.manage"), true);
  assert.equal(access.can(undefined, "members.manage"), false);
});

test("error envelopes are read in every shape the server uses", () => {
  assert.equal(access.readErrorMessage({ error: { message: "Nope" } }, "fb"), "Nope");
  assert.equal(access.readErrorMessage({ error: { code: "TIER_LIMIT_EXCEEDED", message: "Seat limit reached" } }, "fb"), "Seat limit reached");
  assert.equal(access.readErrorMessage({ error: "Too many requests" }, "fb"), "Too many requests");
  assert.equal(access.readErrorMessage({ message: "Legacy" }, "fb"), "Legacy");
  assert.equal(access.readErrorMessage({ reason: "Because" }, "fb"), "Because");
  assert.equal(access.readErrorMessage("plain", "fb"), "plain");
  assert.equal(access.readErrorMessage({ error: { message: "  " } }, "fb"), "fb");
  assert.equal(access.readErrorMessage(null, "fb"), "fb");
  assert.equal(access.readErrorMessage(undefined, "fb"), "fb");
  assert.equal(access.readErrorMessage({ error: 5 }, "fb"), "fb");
  assert.equal(access.readErrorCode({ error: { code: "TIER_LIMIT_EXCEEDED", message: "x" } }), "TIER_LIMIT_EXCEEDED");
  assert.equal(access.readErrorCode({ error: "x" }), undefined);
});

test("errors classify by status, code and context", () => {
  const classify = access.classifyOrgError;
  assert.equal(classify(0, undefined), "network");
  assert.equal(classify(403, { error: { code: "TIER_LIMIT_EXCEEDED", message: "Seat limit" } }), "tier-limit");
  assert.equal(classify(401, undefined), "unauthenticated");
  assert.equal(classify(403, { error: { message: "Only the owner can change an administrator role." } }), "forbidden");
  assert.equal(classify(403, { error: { message: "Custom roles need an Enterprise plan." } }), "enterprise-required");
  assert.equal(classify(404, undefined), "not-found");
  assert.equal(classify(404, undefined, "invitations"), "feature-off");
  assert.equal(classify(409, undefined), "conflict");
  assert.equal(classify(429, undefined), "rate-limited");
  assert.equal(classify(400, undefined), "invalid");
  assert.equal(classify(415, undefined), "invalid");
  assert.equal(classify(503, undefined), "server");
  assert.equal(classify(418, undefined), "unknown");
  for (const kind of ["network", "unauthenticated", "forbidden", "enterprise-required", "tier-limit", "feature-off", "not-found", "conflict", "invalid", "rate-limited", "server", "bad-response", "unknown"]) {
    assert.ok(access.defaultErrorMessage(kind).length > 0, kind);
  }
});

test("member update body sends customRoleID only for member and viewer", () => {
  assert.deepEqual(access.memberUpdateBody("admin", "r1"), { role: "admin" });
  assert.deepEqual(access.memberUpdateBody("member", "r1"), { role: "member", customRoleID: "r1" });
  assert.deepEqual(access.memberUpdateBody("viewer", "r1"), { role: "viewer", customRoleID: "r1" });
  assert.deepEqual(access.memberUpdateBody("member"), { role: "member" });
  assert.deepEqual(access.memberUpdateBody("member", null), { role: "member" });
  assert.deepEqual(access.memberUpdateBody("member", ""), { role: "member" });
});

const methodsWithBodies = () => [
  api.UPDATE_ORG_MEMBER(ORG, USER, "member", "r1"),
  api.REMOVE_ORG_MEMBER(ORG, USER),
  api.CREATE_ORG_ROLE(ORG, "Reviewer", ["node.view"]),
  api.UPDATE_ORG_ROLE(ORG, "r1", { name: "Reviewer" }),
  api.DELETE_ORG_ROLE(ORG, "r1"),
  api.CREATE_RESOURCE_GRANT(ORG, "node", "n1", USER, "node.edit"),
  api.DELETE_RESOURCE_GRANT(ORG, "node", "n1", GRANT),
  api.CREATE_ORG_INVITATION(ORG, "a@b.co", "member"),
  api.REVOKE_ORG_INVITATION(ORG, "i1"),
  api.ACCEPT_TEAM_INVITATION("i1"),
  api.DECLINE_TEAM_INVITATION("i1"),
];

test("every non-GET org helper sends Content-Type: application/json and cookies", () => {
  for (const { url, options } of methodsWithBodies()) {
    assert.notEqual(options.method, "GET", url);
    assert.equal(options.headers["Content-Type"], "application/json", `${options.method} ${url}`);
    assert.equal(options.credentials, "include", url);
  }
});

test("org helpers never send X-Buttery-Org", () => {
  const all = [
    ...methodsWithBodies(),
    api.LIST_ORGANIZATIONS(),
    api.GET_ORG_PERMISSIONS_ME(ORG),
    api.LIST_ORG_MEMBERS(ORG),
    api.LIST_ORG_ROLES(ORG),
    api.LIST_RESOURCE_GRANTS(ORG, "node", "n1"),
    api.LIST_ORG_GRANTS(ORG),
    api.LIST_GRANTABLE_RESOURCES(ORG, "node"),
    api.GET_ORG_SEATS(ORG),
    api.LIST_ORG_INVITATIONS(ORG),
    api.LIST_MY_TEAM_INVITATIONS(),
  ];
  for (const { url, options } of all) {
    assert.ok(!JSON.stringify(options.headers ?? {}).toLowerCase().includes("x-buttery-org"), url);
  }
});

test("update member omits customRoleID for admin and keeps it for member", () => {
  const admin = api.UPDATE_ORG_MEMBER(ORG, USER, "admin", "r1");
  assert.equal(admin.options.method, "PUT");
  assert.deepEqual(JSON.parse(admin.options.body), { role: "admin" });
  const member = api.UPDATE_ORG_MEMBER(ORG, USER, "member", "r1");
  assert.deepEqual(JSON.parse(member.options.body), { role: "member", customRoleID: "r1" });
  const cleared = api.UPDATE_ORG_MEMBER(ORG, USER, "member", null);
  assert.deepEqual(JSON.parse(cleared.options.body), { role: "member" });
});

test("org helpers build the pinned paths and queries", () => {
  assert.equal(api.LIST_ORGANIZATIONS().url, "/api/organizations?personal=exclude&limit=200");
  assert.equal(api.GET_ORG_PERMISSIONS_ME(ORG).url, `/api/organizations/${ORG}/permissions/me`);
  assert.equal(api.LIST_ORG_MEMBERS(ORG).url, `/api/organizations/${ORG}/members?limit=200&offset=0`);
  assert.equal(api.LIST_ORG_MEMBERS(ORG, 200).url, `/api/organizations/${ORG}/members?limit=200&offset=200`);
  assert.equal(api.REMOVE_ORG_MEMBER(ORG, USER).url, `/api/organizations/${ORG}/members/${USER}`);
  assert.equal(api.LIST_ORG_ROLES(ORG).url, `/api/organizations/${ORG}/roles`);
  assert.equal(api.DELETE_ORG_ROLE(ORG, "r1").url, `/api/organizations/${ORG}/roles/r1`);
  assert.equal(api.LIST_RESOURCE_GRANTS(ORG, "node", "n1").url, `/api/organizations/${ORG}/resources/node/n1/grants`);
  assert.equal(api.DELETE_RESOURCE_GRANT(ORG, "node", "n1", GRANT).url, `/api/organizations/${ORG}/resources/node/n1/grants/${GRANT}`);
  assert.deepEqual(JSON.parse(api.CREATE_RESOURCE_GRANT(ORG, "node", "n1", USER, "node.edit").options.body), { userID: USER, permission: "node.edit" });
  assert.equal(api.LIST_ORG_GRANTS(ORG).url, `/api/organizations/${ORG}/grants?limit=50`);
  assert.equal(
    api.LIST_ORG_GRANTS(ORG, { userID: USER, resourceType: "skill", limit: 200, offset: 200 }).url,
    `/api/organizations/${ORG}/grants?limit=200&userID=${USER}&resourceType=skill&offset=200`,
  );
  assert.equal(api.LIST_GRANTABLE_RESOURCES(ORG, "node", { search: "a b" }).url, `/api/organizations/${ORG}/resources/node?limit=25&search=a+b`);
  assert.equal(api.GET_ORG_SEATS(ORG).url, `/api/organizations/${ORG}/seats`);
  assert.equal(api.LIST_ORG_INVITATIONS(ORG).url, `/api/organizations/${ORG}/invitations`);
  assert.equal(api.REVOKE_ORG_INVITATION(ORG, "i1").url, `/api/organizations/${ORG}/invitations/i1`);
  assert.deepEqual(JSON.parse(api.CREATE_ORG_INVITATION(ORG, "a@b.co", "viewer").options.body), { email: "a@b.co", role: "viewer" });
});

test("team invitation helpers build the pinned paths and send an empty JSON body", () => {
  assert.equal(api.LIST_MY_TEAM_INVITATIONS().url, "/api/team/invitations");
  assert.equal(api.LIST_MY_TEAM_INVITATIONS().options.method, "GET");
  assert.equal(api.LIST_MY_TEAM_INVITATIONS().options.credentials, "include");
  const accept = api.ACCEPT_TEAM_INVITATION("i1");
  assert.equal(accept.url, "/api/team/invitations/i1/accept");
  assert.equal(accept.options.method, "POST");
  assert.equal(accept.options.body, "{}");
  const decline = api.DECLINE_TEAM_INVITATION("i1");
  assert.equal(decline.url, "/api/team/invitations/i1/decline");
  assert.equal(decline.options.method, "POST");
  assert.equal(decline.options.body, "{}");
  assert.equal(api.ACCEPT_TEAM_INVITATION("a/b").url, "/api/team/invitations/a%2Fb/accept");
  assert.equal(api.DECLINE_TEAM_INVITATION("c d").url, "/api/team/invitations/c%20d/decline");
});

test("path segments are encoded", () => {
  assert.equal(api.REMOVE_ORG_MEMBER("a/b", "c d").url, "/api/organizations/a%2Fb/members/c%20d");
});

test("no source calls the staff-only users/lookup route", async () => {
  const { readdir } = await import("node:fs/promises");
  const root = new URL("../src/", import.meta.url);
  const files = await readdir(root, { recursive: true });
  const hits = [];
  for (const file of files.filter((f) => /\.(ts|tsx)$/.test(f))) {
    if ((await readFile(new URL(file, root), "utf8")).includes("users/lookup")) hits.push(file);
  }
  assert.deepEqual(hits, []);
});
