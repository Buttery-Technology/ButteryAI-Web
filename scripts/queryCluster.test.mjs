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
const { queryCluster, STREAM_CLOSED_EARLY } = await import(
  await transpile("../src/services/clusterClient.ts", {
    "../api": moduleURL("export const CONNECT_TO_CLUSTER = () => ({});"),
    "./queryStream": await transpile("../src/services/queryStream.ts", { "./queryFailure": await transpile("../src/services/queryFailure.ts") }),
  })
);

const REF = "E-7K3Q-9XDM";
const CUT_SHORT = "The AI provider had an error, so the response above is partial. Try again.";
const UNFINISHED = `Partial answer\n\n${CUT_SHORT} Reference: ${REF}`;
const failure = {
  code: "internal_error",
  message: CUT_SHORT,
  retryable: true,
  reference: REF,
  clusterID: "9A1B2C3D-4E5F-4061-8728-394A5B6C7D01",
  organizationID: "5D7C0E9A-1B2C-4D3E-8F40-5A6B7C8D9E01",
};
const output = (status, text, extra = {}) => ({
  id: "q",
  queryID: "q",
  status,
  processingPercentage: 100,
  nodes: [],
  ...(text === null ? {} : { content: [text] }),
  ...extra,
});
const frame = (object) => `data: ${JSON.stringify(object)}\n\n`;
const chunk = (...args) => frame({ payload: Buffer.from(JSON.stringify(output(...args)), "utf8").toString("base64"), timestamp: 1 });
// DAIS's LocalManagementEngine.buildNodeMetadata
const MANAGEMENT = { nodes: [{ accessLevel: "private", id: "local-management", name: "ManagementEngine" }] };
const managed = (status, text, extra = {}) => chunk(status, text, { ...MANAGEMENT, ...extra });
const message = (text) => ({ content: [{ text, type: "output_text", logprobs: [], annotations: [] }], entity: "remoteModel", status: "inProgress" });
const reasoning = (text) => ({ id: "rs_1", summary: [], type: "reasoning", content: [{ text, type: "reasoning_text" }], status: "inProgress" });
const toolCall = { callId: "call_1", input: '{"node":"node-9"}', name: "drain_node", type: "custom_tool_call", id: "ct_1" };
const done = (extra = {}) => frame({ done: true, ...extra });

const body = (sse, pieceSize, drop) => {
  const bytes = new TextEncoder().encode(sse);
  let offset = 0;
  return new ReadableStream({
    pull(controller) {
      if (offset >= bytes.length) return drop ? controller.error(new TypeError("connection reset")) : controller.close();
      controller.enqueue(bytes.slice(offset, offset + pieceSize));
      offset += pieceSize;
    },
  });
};

// Each stream is read whole and in 5-byte pieces.
const ask = async (sse, { drop = false } = {}) => {
  const outcomes = [];
  for (const pieceSize of [Number.MAX_SAFE_INTEGER, 5]) {
    globalThis.fetch = async () => new Response(body(sse, pieceSize, drop), { status: 200 });
    const shown = [];
    try {
      const result = await queryCluster("cluster.example:443", "token", "hi", undefined, (text) => shown.push(text));
      outcomes.push({ result, shown: shown.at(-1) ?? null });
    } catch (error) {
      outcomes.push({ throws: error.message, shown: shown.at(-1) ?? null });
    }
  }
  assert.deepEqual(outcomes[1], outcomes[0], "5-byte reads match a whole read");
  return outcomes[0];
};

test("queryCluster returns and shows the management reply that a completed chunk without text closes, as a string or an object", async () => {
  const reply = 'Created node "node-9".\n\nStatus:\n- Create node "node-9" — succeeded (verified).';
  for (const shape of [(text) => text, message]) {
    const sse =
      managed("inProgress", shape("I'll create node-9.")) +
      managed("inProgress", null) +
      managed("inProgress", shape('Created node "node-9".')) +
      managed("inProgress", shape(reply)) +
      managed("completed", null, { toolActionSummary: "create_node|node-9" }) +
      done();
    assert.deepEqual(await ask(sse), { result: reply, shown: reply });
  }
});

test("the management engine's cumulative Anthropic text, ending in a completed chunk without text, is the reply", async () => {
  const sse = managed("inProgress", "The") + managed("inProgress", "The key") + managed("inProgress", "The key insight") + managed("completed", null) + done();
  assert.deepEqual(await ask(sse), { result: "The key insight", shown: "The key insight" });
});

test("a pass-through turn ending in a completed chunk without text shows none of its in-progress text", async () => {
  const deltas = chunk("inProgress", "The") + chunk("inProgress", " key") + chunk("inProgress", " insight");
  const cumulative = chunk("inProgress", "The") + chunk("inProgress", "The key") + chunk("inProgress", "The key insight");
  for (const sse of [deltas, cumulative]) {
    assert.deepEqual(await ask(sse + chunk("completed", null) + done()), { result: "", shown: null });
  }
});

test("a think-then-tool turn shows no reasoning", async () => {
  const thought = "The user wants node-9 drained, so I should call";
  const sse =
    chunk("inProgress", null, { content: [reasoning("The user wants")] }) +
    chunk("inProgress", null, { content: [reasoning(thought)] }) +
    chunk("inProgress", null, { content: [reasoning(thought), toolCall] }) +
    chunk("completed", null) +
    done();
  assert.deepEqual(await ask(sse), { result: "", shown: null });
  assert.deepEqual(await ask(chunk("completed", null, { content: [reasoning(thought), message("Drained node-9.")] }) + done()), {
    result: "Drained node-9.",
    shown: "Drained node-9.",
  });
});

test("after a failure, done.error, an error frame, an early close or a dropped connection return what the turn shows", async () => {
  const failed = chunk("inProgress", "Partial answer") + chunk("incomplete", UNFINISHED, { failure });
  const want = { result: UNFINISHED, shown: UNFINISHED };
  assert.deepEqual(await ask(failed + done({ error: "The AI provider had an error. Try again." })), want);
  assert.deepEqual(await ask(failed + frame({ error: "The engine couldn't finish this query. Try again." })), want);
  assert.deepEqual(await ask(failed), want);
  assert.deepEqual(await ask(failed, { drop: true }), want);
  assert.deepEqual(await ask(failed + chunk("inProgress", "more").slice(0, 23), { drop: true }), want);
});

test("without a failure, done.error, an early close or a dropped connection still throw", async () => {
  const answered = chunk("completed", "Partial answer");
  assert.deepEqual(await ask(chunk("inProgress", null) + done({ error: "Query processing failed" })), { throws: "Query processing failed", shown: null });
  assert.deepEqual(await ask(answered), { throws: STREAM_CLOSED_EARLY, shown: "Partial answer" });
  assert.deepEqual(await ask(answered, { drop: true }), { throws: "connection reset", shown: "Partial answer" });
});

test("a turn that completes with nothing to show returns an empty result, and one that ends unfinished returns null", async () => {
  const toolOnly = chunk("inProgress", null) + chunk("inProgress", null, { content: [toolCall] }) + chunk("completed", null, { toolActionSummary: "drain_node|node-9" });
  assert.deepEqual(await ask(toolOnly + done()), { result: "", shown: null });
  assert.deepEqual(await ask(toolOnly + chunk("completed", null) + done()), { result: "", shown: null });
  const blocked = chunk("inProgress", "Partial") + chunk("failed", "This response was blocked by safety policies: unsafe content");
  assert.deepEqual(await ask(blocked + done()), { result: null, shown: null });
  assert.deepEqual(await ask(blocked + chunk("completed", null) + done()), { result: null, shown: null });
  assert.deepEqual(await ask(chunk("inProgress", null) + done()), { result: null, shown: null });
});

test("a chunk without a status counts as completed", async () => {
  assert.deepEqual(await ask(chunk(undefined, "Hello there") + done()), { result: "Hello there", shown: "Hello there" });
  assert.deepEqual(await ask(chunk("inProgress", null) + chunk(undefined, null) + done()), { result: "", shown: null });
});

test("queued and unknown chunks don't end the turn, as in DAIS; incomplete, cancelled and failed ones do", async () => {
  const toolOnly = chunk("inProgress", null, { content: [toolCall] }) + chunk("completed", null);
  for (const status of ["queued", "unknown"]) {
    assert.deepEqual(await ask(chunk(status, null) + toolOnly + done()), { result: "", shown: null }, status);
  }
  for (const status of ["incomplete", "cancelled", "failed"]) {
    assert.deepEqual(await ask(chunk(status, null) + toolOnly + done()), { result: null, shown: null }, status);
  }
});

test("queryCluster shows a plan's completed summary after a failed step, and keeps it when the connection drops", async () => {
  const summary = 'Plan failed at step 1: Delete node "node-7" failed\n\nCompleted steps: 1/2';
  const sse = chunk("completed", UNFINISHED, { failure }) + chunk("inProgress", "Draining node-8") + chunk("completed", null) + chunk("completed", summary);
  assert.deepEqual(await ask(sse + done()), { result: summary, shown: summary });
  assert.deepEqual(await ask(sse, { drop: true }), { result: summary, shown: summary });
});
