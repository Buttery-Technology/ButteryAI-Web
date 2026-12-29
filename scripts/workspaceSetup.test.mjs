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
const ws = await import(await transpile("../src/lib/workspaceSetup.ts"));
const { requestOrg } = await import(await transpile("../src/lib/orgRequest.ts", { "./teamAccess": await transpile("../src/lib/teamAccess.ts") }));

const originalFetch = globalThis.fetch;
const stub = (handler) => {
  globalThis.fetch = async (url, options) => handler(url, options);
};
const respond = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const req = { url: "https://example.test/clusters", options: { method: "POST", credentials: "include" } };

const SESSION = "Your session expired. Please sign in again.";
const EXISTING = { message: "You already have a Workspace on this account.", existing: true };
const TIER_MESSAGE = "Your Free plan allows 1 cluster. Upgrade your plan to add more.";
const TIER_RESULT = { message: "Your Free plan allows 1 Workspace. Upgrade your plan to add more." };
const OFFLINE = "Couldn't reach the server. Check your connection and try again.";

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("setupStepFromParam maps cluster, create and join and defaults to profile", () => {
  assert.equal(ws.setupStepFromParam("cluster"), "cluster");
  assert.equal(ws.setupStepFromParam("create"), "create");
  assert.equal(ws.setupStepFromParam("join"), "join");
  for (const value of [null, "", "x", "profile"]) assert.equal(ws.setupStepFromParam(value), "profile");
});

test("defaultWorkspaceName uses the first name", () => {
  assert.equal(ws.defaultWorkspaceName("Jonathan Holland"), "Jonathan's Workspace");
  assert.equal(ws.defaultWorkspaceName("  Ada  "), "Ada's Workspace");
  for (const value of ["", "   ", null, undefined]) assert.equal(ws.defaultWorkspaceName(value), "");
});

test("canCreateWorkspace needs a non-blank name and no request in flight", () => {
  assert.equal(ws.canCreateWorkspace("Acme", false), true);
  assert.equal(ws.canCreateWorkspace("   ", false), false);
  assert.equal(ws.canCreateWorkspace("", false), false);
  assert.equal(ws.canCreateWorkspace("Acme", true), false);
});

test("createWorkspaceBody trims and sends open access", () => {
  const body = ws.createWorkspaceBody("  Acme  ");
  assert.deepEqual(body, { name: "Acme", access: "open" });
  assert.equal(JSON.stringify(body), '{"name":"Acme","access":"open"}');
});

test("readCreatedWorkspaceID returns the id or null", () => {
  assert.equal(ws.readCreatedWorkspaceID({ id: "9A1B2C3D-0000-4000-8000-000000000001" }), "9A1B2C3D-0000-4000-8000-000000000001");
  for (const value of [null, undefined, "x", {}, { id: 1 }, { id: "  " }]) assert.equal(ws.readCreatedWorkspaceID(value), null);
});

test("workspaceText rewrites every Server phrase", () => {
  const cases = [
    ["Cluster Health", "Workspace Health"],
    ["Your cluster is ready to receive queries.", "Your Workspace is ready to receive queries."],
    ["Your cluster hasn't been evaluated yet.", "Your Workspace hasn't been evaluated yet."],
    ["Overall cluster performance score.", "Overall Workspace performance score."],
    ["Add knowledge to improve your cluster's responses.", "Add knowledge to improve your Workspace's responses."],
    ["Your cluster is ready to go live.", "Your Workspace is ready to go live."],
    ["Your cluster is ready to deploy. Upgrade to Pro to deploy to the cloud.", "Your Workspace is ready to deploy. Upgrade to Pro to deploy to the cloud."],
    ["Deploy Cluster", "Deploy Workspace"],
    ["Tokens consumed in the Cluster.", "Tokens consumed in the Workspace."],
    ["Total queries processed by the cluster.", "Total queries processed by the Workspace."],
    ["See how advisors perform in the Cluster.", "See how advisors perform in the Workspace."],
    ["You've reached your Free plan limit for clusters. Upgrade to add more.", "You've reached your Free plan limit for Workspaces. Upgrade to add more."],
    ["Create a Cluster", "Create a Workspace"],
    ["Organize your AI nodes into a cluster to get started.", "Organize your AI nodes into a Workspace to get started."],
    ["Join a Cluster", "Join a Workspace"],
    ["Have an invite code? Join an existing cluster.", "Have an invite code? Join an existing Workspace."],
    ["clusterID", "clusterID"],
    ["Knowledge", "Knowledge"],
  ];
  for (const [input, expected] of cases) {
    assert.equal(ws.workspaceText(input), expected);
    assert.equal(ws.workspaceText(ws.workspaceText(input)), ws.workspaceText(input));
  }
});

test("localizeCards rewrites header, title and description only", () => {
  const card = {
    type: "onboarding",
    header: "Get Started",
    title: "Create a Cluster",
    description: "Organize your AI nodes into a cluster to get started.",
    actionType: "sheet",
    actionTarget: "createCluster",
    order: 1,
    status: "good",
  };
  const input = [card];
  const [result] = ws.localizeCards(input);
  assert.equal(result.title, "Create a Workspace");
  assert.equal(result.description, "Organize your AI nodes into a Workspace to get started.");
  assert.equal(result.header, "Get Started");
  assert.equal(result.actionTarget, "createCluster");
  assert.equal(result.type, "onboarding");
  assert.equal(result.order, 1);
  assert.equal(result.status, "good");
  assert.equal(input[0], card);
  assert.equal(card.title, "Create a Cluster");
  assert.equal(ws.localizeCards([{ ...card, header: "Cluster Health" }])[0].header, "Workspace Health");
});

test("onboardingCardPath routes sheet cards", () => {
  assert.equal(ws.onboardingCardPath({ actionType: "sheet", actionTarget: "createCluster" }), "/setup?step=create");
  assert.equal(ws.onboardingCardPath({ actionType: "sheet", actionTarget: "joinCluster" }), "/setup?step=join");
  assert.equal(ws.onboardingCardPath({ actionType: "sheet", actionTarget: "deployCluster" }), null);
  assert.equal(ws.onboardingCardPath({ actionType: "navigate", actionTarget: "createCluster" }), null);
  assert.equal(ws.onboardingCardPath({ actionType: "none", actionTarget: "" }), null);
});

test("createWorkspaceFailure maps statuses and codes", () => {
  assert.deepEqual(ws.createWorkspaceFailure({ status: 401, kind: "unauthenticated", message: "x" }), { message: SESSION, signedOut: true });
  assert.deepEqual(
    ws.createWorkspaceFailure({ status: 403, kind: "forbidden", code: "USER_HAS_CLUSTER", message: "You already have a cluster on this account." }),
    EXISTING,
  );
  assert.deepEqual(ws.createWorkspaceFailure({ status: 403, kind: "tier-limit", code: "TIER_LIMIT_EXCEEDED", message: TIER_MESSAGE }), TIER_RESULT);
  assert.deepEqual(
    ws.createWorkspaceFailure({ status: 403, kind: "tier-limit", code: "TIER_LIMIT_EXCEEDED", message: "Cluster creation isn't available on your current plan." }),
    { message: "Workspace creation isn't available on your current plan." },
  );
  assert.deepEqual(
    ws.createWorkspaceFailure({ status: 409, kind: "conflict", message: "Refresh your active organization before creating a cluster." }),
    { message: "Refresh your active organization before creating a Workspace." },
  );
  assert.deepEqual(ws.createWorkspaceFailure({ status: 0, kind: "network", message: OFFLINE }), { message: OFFLINE });
  assert.deepEqual(ws.createWorkspaceFailure({ status: 429, kind: "rate-limited", message: "Too many requests. Try again shortly." }), { message: "Too many requests. Try again shortly." });
  for (const failure of [
    { status: 500, kind: "server", message: "The server hit an error. Try again." },
    { status: 400, kind: "invalid", message: "That request wasn't accepted." },
    { status: 418, kind: "unknown", message: "Something went wrong." },
  ]) {
    assert.deepEqual(ws.createWorkspaceFailure(failure), { message: "Couldn't create your Workspace. Try again." });
  }
});

test("joinWorkspaceFailure maps invite statuses", () => {
  assert.deepEqual(ws.joinWorkspaceFailure({ status: 404, kind: "not-found", message: "Invalid invite code." }), { message: "Invalid invite code." });
  assert.deepEqual(ws.joinWorkspaceFailure({ status: 409, kind: "conflict", message: "You are already a member of this cluster." }), {
    message: "You are already a member of this Workspace.",
  });
  assert.deepEqual(ws.joinWorkspaceFailure({ status: 410, kind: "unknown", message: "This invite has been revoked." }), { message: "This invite has been revoked." });
  assert.deepEqual(ws.joinWorkspaceFailure({ status: 410, kind: "unknown", message: "Something went wrong." }), { message: "This invite is no longer valid." });
  assert.deepEqual(ws.joinWorkspaceFailure({ status: 401, kind: "unauthenticated", message: "x" }), { message: SESSION, signedOut: true });
  assert.deepEqual(ws.joinWorkspaceFailure({ status: 429, kind: "rate-limited", message: "Too many requests. Try again shortly." }), { message: "Too many requests. Try again shortly." });
  assert.deepEqual(ws.joinWorkspaceFailure({ status: 0, kind: "network", message: OFFLINE }), { message: OFFLINE });
  assert.deepEqual(ws.joinWorkspaceFailure({ status: 500, kind: "server", message: "The server hit an error. Try again." }), { message: "Couldn't join the Workspace. Try again." });
});

test("Server wire shapes through requestOrg map to Workspace copy", async () => {
  stub(() => respond(403, { error: { code: "USER_HAS_CLUSTER", message: "You already have a cluster on this account." } }));
  assert.deepEqual(ws.createWorkspaceFailure(await requestOrg(req)), EXISTING);

  stub(() => respond(403, { error: { code: "TIER_LIMIT_EXCEEDED", message: TIER_MESSAGE, resource: "clusters.create", current: 0, limit: 1, tier: "free" } }));
  assert.deepEqual(ws.createWorkspaceFailure(await requestOrg(req)), TIER_RESULT);

  stub(() => new Response("", { status: 403 }));
  const forbidden = await requestOrg(req);
  assert.equal(forbidden.kind, "forbidden");
  assert.deepEqual(ws.createWorkspaceFailure(forbidden), { message: "You don't have permission to do that." });

  stub(() => respond(409, { error: { message: "Refresh your active organization before creating a cluster." } }));
  assert.deepEqual(ws.createWorkspaceFailure(await requestOrg(req)), { message: "Refresh your active organization before creating a Workspace." });

  stub(() => new Response("", { status: 401 }));
  assert.deepEqual(ws.createWorkspaceFailure(await requestOrg(req)), { message: SESSION, signedOut: true });

  stub(() => respond(200, { id: "9A1B2C3D-0000-4000-8000-000000000001" }));
  const created = await requestOrg(req);
  assert.equal(created.ok, true);
  assert.equal(ws.readCreatedWorkspaceID(created.data), "9A1B2C3D-0000-4000-8000-000000000001");

  stub(() => respond(410, { error: { message: "This invite has been revoked." } }));
  assert.deepEqual(ws.joinWorkspaceFailure(await requestOrg(req)), { message: "This invite has been revoked." });

  stub(() => respond(404, { error: { message: "Invalid invite code." } }));
  assert.deepEqual(ws.joinWorkspaceFailure(await requestOrg(req)), { message: "Invalid invite code." });

  stub(() => respond(409, { error: { message: "You are already a member of this cluster." } }));
  assert.deepEqual(ws.joinWorkspaceFailure(await requestOrg(req)), { message: "You are already a member of this Workspace." });

  stub(() => {
    throw new TypeError("fetch failed");
  });
  const offline = await requestOrg(req);
  assert.deepEqual(ws.createWorkspaceFailure(offline), { message: OFFLINE });
  assert.deepEqual(ws.joinWorkspaceFailure(offline), { message: OFFLINE });
});

test("workspaceText leaves user-chosen names as typed", () => {
  assert.equal(ws.workspaceText("Cluster 1 Setup", ["Cluster 1"]), "Cluster 1 Setup");
  assert.equal(ws.workspaceText("Cluster 1 Setup"), "Workspace 1 Setup");
  assert.equal(ws.workspaceText("My cluster (v2) joined your cluster.", ["My cluster (v2)"]), "My cluster (v2) joined your Workspace.");
  assert.equal(ws.workspaceText("Cluster A and Cluster AB", ["Cluster A", "Cluster AB"]), "Cluster A and Cluster AB");
  assert.equal(ws.workspaceText("Your cluster is ready.", ["", "  "]), "Your Workspace is ready.");
  const names = ["b", "Cluster AB"];
  ws.workspaceText("x", names);
  assert.deepEqual(names, ["b", "Cluster AB"]);
});

test("workspaceText protects user names only as whole words", () => {
  assert.equal(ws.workspaceText("Your cluster is ready.", ["ste"]), "Your Workspace is ready.");
  assert.equal(ws.workspaceText("Cluster 10 joined your cluster.", ["Cluster 1"]), "Workspace 10 joined your Workspace.");
  assert.equal(ws.workspaceText("ste joined your cluster.", ["ste"]), "ste joined your Workspace.");
  assert.equal(ws.workspaceText("“My cluster (v2)” joined your cluster.", ["My cluster (v2)"]), "“My cluster (v2)” joined your Workspace.");
});

test("workspaceText still rewrites when a user name is only the cluster word", () => {
  for (const name of ["Cluster", "clusters", " CLUSTER "]) {
    assert.equal(ws.workspaceText("Cluster Health", [name]), "Workspace Health");
  }
});

test("localizeCards keeps node names in every card field", () => {
  const card = { header: "Cluster Node", title: "Cluster Node Setup", description: "Finish setting up Cluster Node in your cluster.", actionType: "none", actionTarget: "" };
  const [result] = ws.localizeCards([card], ["Cluster Node"]);
  assert.equal(result.header, "Cluster Node");
  assert.equal(result.title, "Cluster Node Setup");
  assert.equal(result.description, "Finish setting up Cluster Node in your Workspace.");
});
