import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { afterEach, test } from "node:test";
import ts from "typescript";

const moduleURL = (source) => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const transpile = async (path) =>
  ts.transpileModule(await readFile(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText;

const cloud = await import(moduleURL(await transpile("../src/lib/cloud.ts")));
const teamAccessURL = moduleURL(await transpile("../src/lib/teamAccess.ts"));
const api = await (async () => {
  let source = await transpile("../src/api.ts");
  assert.ok(source.includes("import.meta.env.VITE_API_URL"));
  source = source.replaceAll("import.meta.env.VITE_API_URL", "undefined").replaceAll('"./lib/teamAccess"', `"${teamAccessURL}"`);
  return import(moduleURL(source));
})();

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const A = "AAAAAAAA-0000-4000-8000-000000000001";
const B = "BBBBBBBB-0000-4000-8000-000000000002";
const C = "CCCCCCCC-0000-4000-8000-000000000003";
const D = "DDDDDDDD-0000-4000-8000-000000000004";
const node = (id, name, extra = {}) => ({ id, name, model: "m", provider: "deepinfra", ...extra });
const deployment = (extra = {}) => ({
  id: "DEP-1",
  clusterID: "CL-1",
  name: "Support",
  kind: "cluster",
  nodes: [node(A, "Triage"), node(B, "Writer"), node(C, "Checker")],
  status: "ready",
  hasProductKey: false,
  ...extra,
});
const models = [
  { model: "m", provider: "deepinfra" },
  { model: "g", provider: "vertex" },
];
const ALL = ["chat", "node.interact", "node.create", "workflow.view", "knowledge.view"];

test("labels and IDs", () => {
  assert.equal(cloud.sameID(A.toLowerCase(), A), true);
  assert.equal(cloud.sameID(A, null), false);
  assert.equal(cloud.statusLabel("ready"), "Ready");
  assert.equal(cloud.statusLabel(""), "Unknown");
  assert.equal(cloud.nodeCountLabel({ kind: "node", nodes: [node(A, "x")] }), "Single node");
  assert.equal(cloud.nodeCountLabel(deployment()), "3 nodes");
  assert.equal(cloud.providerLabel("deepinfra"), "DeepInfra");
  assert.equal(cloud.providerLabel("vertex"), "Google Cloud");
  assert.equal(cloud.nodeName(deployment(), B.toLowerCase()), "Writer");
  assert.equal(cloud.nodeName(deployment(), D), "Unknown node");
  assert.equal(cloud.stepCountLabel(1), "1 step");
  assert.equal(cloud.stepCountLabel(3), "3 steps");
});

test("Settings entry and Deploy follow the listing, plan and role", () => {
  assert.equal(cloud.showCloudEntry(null), false);
  assert.equal(cloud.showCloudEntry({ models: [], deployments: [] }), false);
  assert.equal(cloud.showCloudEntry({ models: [], deployments: [deployment()] }), true);
  const listing = { models, deployments: [] };
  assert.equal(cloud.canDeploy(listing, undefined, undefined), true);
  assert.equal(cloud.canDeploy(listing, [{ key: "api_keys" }], undefined), false);
  assert.equal(cloud.canDeploy(listing, [{ key: "deployment.cloud" }], ["chat"]), false);
  assert.equal(cloud.canDeploy({ models: [], deployments: [] }, undefined, undefined), false);
});

test("chat needs a ready deployment plus chat, node interaction, and workflow/knowledge view when used", () => {
  const nodeTarget = { kind: "node", id: A };
  assert.equal(cloud.canChat(deployment(), nodeTarget, ALL), true);
  assert.equal(cloud.canChat(deployment({ status: "publishing" }), nodeTarget, ALL), false);
  assert.equal(cloud.canChat(deployment(), nodeTarget, ["chat"]), false);
  assert.equal(cloud.canChat(deployment(), { kind: "workflow", id: "W" }, ["chat", "node.interact"]), false);
  assert.equal(cloud.canChat(deployment(), { kind: "workflow", id: "W" }, ["chat", "node.interact", "workflow.view"]), true);
  const withKnowledge = deployment({ nodes: [node(A, "Triage", { knowledgeIDs: ["K"] })] });
  assert.equal(cloud.canChat(withKnowledge, nodeTarget, ["chat", "node.interact"]), false);
  assert.equal(cloud.canChat(withKnowledge, nodeTarget, ["chat", "node.interact", "knowledge.view"]), true);
});

test("key access matches the Server gate: api_keys + deployment.cloud, then node.create + chat + node.interact", () => {
  assert.equal(cloud.keyAccess(undefined, undefined), "allowed");
  assert.equal(cloud.keyAccess([{ key: "deployment.cloud" }], undefined), "plan");
  assert.equal(cloud.keyAccess([{ key: "api_keys" }], undefined), "plan");
  const both = [{ key: "api_keys" }, { key: "deployment.cloud" }];
  assert.equal(cloud.keyAccess(both, ["chat", "node.interact"]), "permission");
  assert.equal(cloud.keyAccess(both, ["chat", "node.interact", "node.create"]), "allowed");
});

test("consult targets are manual links only; the query body carries the right IDs", () => {
  const dep = deployment({
    links: [
      { from: A, to: B },
      { from: A, to: C, trigger: "manual" },
      { from: A, to: D, trigger: "onSuccess" },
      { from: B, to: C },
    ],
  });
  assert.deepEqual(
    cloud.consultTargets(dep, A.toLowerCase()).map((n) => n.name),
    ["Writer", "Checker"],
  );
  assert.deepEqual(cloud.queryBody("hi", { kind: "node", id: A }, null), { query: "hi", nodeID: A });
  assert.deepEqual(cloud.queryBody("hi", { kind: "node", id: A }, B), { query: "hi", nodeID: A, consultNodeID: B });
  assert.deepEqual(cloud.queryBody("hi", { kind: "workflow", id: "W" }, B), { query: "hi", workflowID: "W" });
});

test("chain path follows automatic links, one hop unless chained, never revisits", () => {
  const links = [
    { from: A, to: B, trigger: "onSuccess" },
    { from: B, to: C, trigger: "contains", phrase: "escalate" },
    { from: C, to: A, trigger: "onSuccess" },
    { from: A, to: C, trigger: "manual" },
  ];
  const oneHop = deployment({ links });
  assert.deepEqual(
    cloud.chainPath(oneHop, A, null).map((l) => l.to),
    [B],
  );
  assert.equal(cloud.needsChainUpgrade(oneHop), true);
  const chained = deployment({ links, chainedLinks: true });
  assert.deepEqual(
    cloud.chainPath(chained, A, null).map((l) => l.to),
    [B, C],
  );
  assert.equal(cloud.needsChainUpgrade(chained), false);
  assert.deepEqual(
    cloud.chainPath(chained, A, C).map((l) => l.to),
    [C],
  );
  assert.deepEqual(cloud.chainPath(deployment(), A, null), []);
  assert.equal(cloud.needsChainUpgrade(deployment({ links: [{ from: A, to: B, trigger: "onSuccess" }] })), false);

  const many = Array.from({ length: 12 }, (_, i) => node(`N${i}`, `n${i}`));
  const line = many.slice(1).map((n, i) => ({ from: many[i].id, to: n.id, trigger: "onSuccess" }));
  assert.equal(cloud.chainPath(deployment({ nodes: many, links: line, chainedLinks: true }), "N0", null).length, 7);
});

test("API sample shows headers and a key-sorted body", () => {
  assert.equal(
    cloud.apiSample({ query: "Hello", nodeID: A, consultNodeID: B }),
    `Authorization: Bearer <deployment key>\nContent-Type: application/json\n\n{\n  "consultNodeID": "${B}",\n  "nodeID": "${A}",\n  "query": "Hello"\n}`,
  );
});

test("run usage reads credits or a token total, marking estimates", () => {
  const steps = [
    { nodeID: A, model: "m", provider: "deepinfra", inputTokens: 1200, outputTokens: 34, estimated: false },
    { nodeID: B, model: "m", provider: "deepinfra", inputTokens: 10, outputTokens: 5, estimated: true },
  ];
  assert.equal(cloud.runUsage(steps, true), "Billed in credits");
  assert.equal(cloud.runUsage(steps, false), "≈ 1,249 tokens");
  assert.equal(cloud.runUsage(steps.slice(0, 1), false), "1,234 tokens");
  assert.equal(cloud.stepTokens(steps[0]), "1,200 input · 34 output tokens");
  assert.equal(cloud.stepTokens(steps[1]), "10 input · 5 output tokens (estimated)");
});

test("splitTerms trims, drops blanks and case-insensitive repeats", () => {
  assert.deepEqual(cloud.splitTerms(" billing, Refunds\nrefunds,, \n"), ["billing", "Refunds"]);
});

test("new-node manifest validation", () => {
  const draft = { name: " Support bot ", model: models[0], topics: "a, b", keywords: "", instructions: " Be brief. " };
  const ok = cloud.buildNodeManifest(draft, models, ["Other"], () => "NEW-ID");
  assert.deepEqual(ok, {
    ok: true,
    manifest: {
      name: "Support bot",
      kind: "node",
      nodes: [{ id: "NEW-ID", name: "Support bot", model: "m", provider: "deepinfra", instructions: "Be brief.", topics: ["a", "b"] }],
    },
  });
  const fail = (patch, names = []) => cloud.buildNodeManifest({ ...draft, ...patch }, models, names, () => "X").message;
  assert.equal(fail({ name: "  " }), "Enter a shorter, nonempty deployment name.");
  assert.equal(fail({ name: "x".repeat(161) }), "Enter a shorter, nonempty deployment name.");
  assert.equal(fail({ model: null }), "Choose an available model.");
  assert.equal(fail({ model: { model: "gone", provider: "deepinfra" } }), "Choose an available model.");
  assert.equal(fail({}, ["support BOT"]), "Choose a different name. This deployment name is already in use.");
  assert.equal(fail({ instructions: "x".repeat(8193) }), "Instructions for Support bot exceed 8,192 bytes.");
  assert.equal(fail({ instructions: "a\0b" }), "Remove null characters from instructions for Support bot.");
  assert.equal(fail({ topics: Array.from({ length: 33 }, (_, i) => `t${i}`).join(",") }), "Enter up to 32 topics for Support bot.");
  assert.equal(fail({ keywords: "k".repeat(129) }), "Use nonempty keywords of up to 128 bytes each for Support bot.");
});

test("endpoints: owner routes, encoded IDs, and the exact NDJSON Accept header", () => {
  const get = api.GET_CLOUD("CL/1");
  assert.equal(get.url, "/api/cloud/clusters/CL%2F1");
  assert.equal(get.options.credentials, "include");
  const create = api.CREATE_CLOUD_DEPLOYMENT("CL", { name: "x", kind: "node", nodes: [] });
  assert.equal(create.url, "/api/cloud/clusters/CL/deployments");
  assert.equal(create.options.method, "POST");
  assert.deepEqual(JSON.parse(create.options.body), { name: "x", kind: "node", nodes: [] });
  assert.equal(api.STOP_CLOUD_DEPLOYMENT("CL", "D 1").url, "/api/cloud/clusters/CL/deployments/D%201");
  assert.equal(api.STOP_CLOUD_DEPLOYMENT("CL", "D").options.method, "DELETE");
  const issue = api.ISSUE_CLOUD_KEY("CL", "D");
  assert.equal(issue.url, "/api/cloud/clusters/CL/deployments/D/key");
  assert.equal(issue.options.method, "POST");
  assert.equal(issue.options.body, "{}");
  assert.equal(api.REVOKE_CLOUD_KEY("CL", "D").options.method, "DELETE");
  const query = api.QUERY_CLOUD("CL", "D", { query: "hi", nodeID: A });
  assert.equal(query.url, "/api/cloud/clusters/CL/deployments/D/query");
  assert.equal(query.options.headers.Accept, "application/x-ndjson");
  assert.equal(query.options.headers["Content-Type"], "application/json");
  assert.equal(query.options.credentials, "include");
  assert.deepEqual(JSON.parse(query.options.body), { query: "hi", nodeID: A });
});

const reply = { text: "Done", model: "m", provider: "deepinfra", queryID: "Q", inputTokens: 3, outputTokens: 4, steps: [] };
const streamOf = (chunks) =>
  new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk));
      controller.close();
    },
  });
const ndjson = (chunks, status = 200) => new Response(streamOf(chunks), { status, headers: { "Content-Type": "application/x-ndjson" } });
const run = async (response) => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    if (response instanceof Error) throw response;
    return response;
  };
  const seen = [];
  const result = await cloud.runCloudQuery({ url: "/q", options: {} }, (p) => seen.push(p));
  return { result, seen, calls };
};

test("query stream: steps then done, split across chunks", async () => {
  const step = { nodeID: A, model: "m", provider: "deepinfra", inputTokens: 1, outputTokens: 2, estimated: false };
  const { result, seen, calls } = await run(
    ndjson([
      `{"event":"started","nodeID":"${A}"}\n{"event":"comp`,
      `leted","nodeID":"${A}","output":"draft","step":${JSON.stringify(step)}}\n`,
      `{"event":"done","reply":${JSON.stringify(reply)}}\n`,
    ]),
  );
  assert.deepEqual(result, { ok: true, reply });
  assert.equal(calls, 1);
  assert.equal(seen[0].running, A);
  assert.deepEqual(seen[1].steps, [{ nodeID: A, output: "draft", step }]);
  assert.equal(seen.at(-1).reply.text, "Done");
});

test("query: plain JSON reply is accepted", async () => {
  const { result } = await run(new Response(JSON.stringify(reply), { headers: { "Content-Type": "application/json" } }));
  assert.deepEqual(result, { ok: true, reply });
});

test("query: failed event after a step is a partial failure with the status message", async () => {
  const { result } = await run(ndjson([`{"event":"completed","nodeID":"${A}"}\n{"event":"failed","status":404}\n`]));
  assert.deepEqual(result, { ok: false, message: cloud.cloudErrorMessage(404), partial: true });
});

test("query: an unreadable line stops the run as a bad response", async () => {
  const { result } = await run(ndjson([`{"event":"started","nodeID":"${A}"}\nnot json\n`]));
  assert.deepEqual(result, { ok: false, message: cloud.cloudErrorMessage("bad-response"), partial: false });
});

test("query: a stream that ends without done reads as a network drop and is not retried", async () => {
  const { result, calls } = await run(ndjson([`{"event":"completed","nodeID":"${A}"}\n`]));
  assert.deepEqual(result, { ok: false, message: cloud.cloudErrorMessage("network"), partial: true });
  assert.equal(calls, 1);
});

test("query: fetch failure and HTTP errors map to the Mac copy", async () => {
  assert.deepEqual((await run(new TypeError("offline"))).result, { ok: false, message: cloud.cloudErrorMessage("network"), partial: false });
  assert.deepEqual((await run(new Response("", { status: 403 }))).result, { ok: false, message: cloud.cloudErrorMessage(403), partial: false });
  assert.equal(cloud.cloudErrorMessage(404), "This cluster or deployment is unavailable to your account.");
  assert.equal(cloud.cloudErrorMessage("network"), "Couldn’t reach Buttery Cloud. Refresh to check the deployment before retrying.");
});

test("queryTooLong: counts UTF-8 bytes against the Server's 32,768-byte cap", () => {
  assert.equal(cloud.MAX_QUERY_BYTES, 32768);
  assert.equal(cloud.queryTooLong("a".repeat(32768)), false);
  assert.equal(cloud.queryTooLong("a".repeat(32769)), true);
  assert.equal(cloud.queryTooLong("€".repeat(10922)), false);
  assert.equal(cloud.queryTooLong("€".repeat(10923)), true);
  const emoji = "😀".repeat(8193);
  assert.ok(emoji.length < cloud.MAX_QUERY_BYTES);
  assert.equal(cloud.queryTooLong(emoji), true);
});

test("listingFailure: maps a listing result to the failure to show", () => {
  const listing = { models: [], deployments: [] };
  assert.equal(cloud.listingFailure(null), null);
  assert.equal(cloud.listingFailure({ ok: true, status: 200, data: listing }), null);
  assert.equal(cloud.listingFailure({ ok: true, status: 200, data: null }), "bad-response");
  assert.equal(cloud.listingFailure({ ok: false, status: 0, kind: "network", message: "x" }), "network");
  assert.equal(cloud.listingFailure({ ok: false, status: 429, kind: "rate-limited", message: "x" }), 429);
});
