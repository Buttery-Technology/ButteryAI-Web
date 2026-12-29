import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const { outputText } = ts.transpileModule(await readFile(new URL("../src/lib/nodeRoute.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const { clusterForNode, createdNodeID, isNodeID, nodeFailureDisplay, nodeInlineFailure, nodeLoadFailure, nodePath, parseNodeRoute, sameNodeID } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);

const U = "7C9E6679-7425-40DE-944B-E07FC1F90AE7";

test("parseNodeRoute sends bare /node to the root", () => {
  assert.deepEqual(parseNodeRoute("/node"), { kind: "root" });
  assert.deepEqual(parseNodeRoute("/node/"), { kind: "root" });
});

test("parseNodeRoute reads the node id from the path", () => {
  assert.deepEqual(parseNodeRoute(`/node/${U}/overview`), { kind: "node", nodeID: U });
  assert.deepEqual(parseNodeRoute(`/node/${U}/settings`), { kind: "node", nodeID: U });
  assert.deepEqual(parseNodeRoute(`/node/${U}`), { kind: "node", nodeID: U });
  assert.deepEqual(parseNodeRoute(`/node/${U}/settings/`), { kind: "node", nodeID: U });
});

test("parseNodeRoute keeps the id as given in either case", () => {
  const lower = U.toLowerCase();
  assert.deepEqual(parseNodeRoute(`/node/${lower}/overview`), { kind: "node", nodeID: lower });
  assert.deepEqual(parseNodeRoute(`/node/${U}/overview`), { kind: "node", nodeID: U });
});

test("parseNodeRoute treats names and junk as legacy without throwing", () => {
  assert.deepEqual(parseNodeRoute("/node/new"), { kind: "legacy" });
  assert.deepEqual(parseNodeRoute("/node/My%20Node/overview"), { kind: "legacy" });
  assert.deepEqual(parseNodeRoute("/node/undefined/overview"), { kind: "legacy" });
  assert.doesNotThrow(() => parseNodeRoute("/node/%E0%A4%A/overview"));
  assert.deepEqual(parseNodeRoute("/node/%E0%A4%A/overview"), { kind: "legacy" });
});

test("isNodeID accepts UUIDs of either case and rejects everything else", () => {
  assert.equal(isNodeID(U), true);
  assert.equal(isNodeID(U.toLowerCase()), true);
  for (const bad of ["", "undefined", "new", "My Node", U.slice(0, 35), `${U}0`, null, undefined, 42, {}]) {
    assert.equal(isNodeID(bad), false, String(bad));
  }
});

test("nodePath builds overview and settings paths", () => {
  assert.equal(nodePath(U), `/node/${U}/overview`);
  assert.equal(nodePath(U, "settings"), `/node/${U}/settings`);
});

test("sameNodeID compares case-insensitively and rejects empty ids", () => {
  assert.equal(sameNodeID(U, U.toLowerCase()), true);
  assert.equal(sameNodeID(U, "00000000-0000-0000-0000-000000000000"), false);
  for (const empty of [undefined, null, ""]) {
    assert.equal(sameNodeID(empty, U), false);
    assert.equal(sameNodeID(U, empty), false);
    assert.equal(sameNodeID(empty, empty), false);
  }
});

test("createdNodeID reads only a valid id from the create response", () => {
  assert.equal(createdNodeID({ id: U }), U);
  for (const body of [{}, { name: "x" }, { id: 5 }, { id: "nope" }, null, "str", undefined]) {
    assert.equal(createdNodeID(body), null, JSON.stringify(body));
  }
});

test("nodeLoadFailure maps failure kinds to panel copy", () => {
  for (const kind of ["not-found", "invalid"]) {
    assert.deepEqual(nodeLoadFailure(kind), {
      title: "Node not found",
      body: "This node doesn't exist, or you don't have access to it.",
      canRetry: false,
    });
  }
  assert.deepEqual(nodeLoadFailure("forbidden"), {
    title: "No access to this node",
    body: "Ask the node's owner to share it with you.",
    canRetry: false,
  });
  assert.deepEqual(nodeLoadFailure("unauthenticated"), {
    title: "Session expired",
    body: "Sign in again to view this node.",
    canRetry: false,
  });
  assert.deepEqual(nodeLoadFailure("network"), {
    title: "Can't reach the server",
    body: "Check your connection and try again.",
    canRetry: true,
  });
  for (const kind of ["server", "rate-limited", "bad-response", "unknown"]) {
    assert.deepEqual(nodeLoadFailure(kind), {
      title: "Couldn't load this node",
      body: "Something went wrong. Try again.",
      canRetry: true,
    });
  }
});

test("nodeFailureDisplay keeps a loaded node on screen for retryable and owner-only failures", () => {
  assert.equal(nodeFailureDisplay(null, true), null);
  assert.equal(nodeFailureDisplay(undefined, false), null);
  assert.equal(nodeFailureDisplay("network", false), "page");
  assert.equal(nodeFailureDisplay("network", true), "inline");
  assert.equal(nodeFailureDisplay("server", true), "inline");
  assert.equal(nodeFailureDisplay("forbidden", true), "inline");
  assert.equal(nodeFailureDisplay("forbidden", false), "page");
  for (const kind of ["not-found", "invalid", "unauthenticated"]) {
    assert.equal(nodeFailureDisplay(kind, true), "page", kind);
    assert.equal(nodeFailureDisplay(kind, false), "page", kind);
  }
});

test("nodeInlineFailure explains owner-only details and reuses the rest", () => {
  assert.deepEqual(nodeInlineFailure("forbidden"), { title: "Only the owner sees this node's details", body: "Its scores, cards and settings are visible to the node's owner.", canRetry: false });
  assert.deepEqual(nodeInlineFailure("network"), nodeLoadFailure("network"));
  assert.deepEqual(nodeInlineFailure("server"), nodeLoadFailure("server"));
});

test("clusterForNode finds the Workspace that holds the node", () => {
  const OTHER = "9A1B2C3D-0000-4000-8000-000000000001";
  const info = { ipAddress: "10.0.0.2", port: 443 };
  const body = {
    clusters: [
      { clusterID: "default", nodes: [{ id: OTHER }], connectionInfo: { ipAddress: "10.0.0.1", port: 443 } },
      { clusterID: "second", nodes: [{ id: U.toLowerCase() }], connectionInfo: info },
    ],
    total: 2,
  };
  assert.deepEqual(clusterForNode(body, U), { clusterID: "second", connectionInfo: info });
  assert.deepEqual(clusterForNode({ clusters: [{ clusterID: "bare", nodes: [{ id: U }] }] }, U), { clusterID: "bare" });
  assert.equal(clusterForNode(body, "7C9E6679-7425-40DE-944B-000000000000"), null);
  for (const bad of [null, undefined, "x", {}, { clusters: "x" }, { clusters: [null, 1, { clusterID: 2, nodes: [{ id: U }] }, { clusterID: "n", nodes: "x" }, { clusterID: "z", nodes: [null] }] }]) {
    assert.equal(clusterForNode(bad, U), null);
  }
});
