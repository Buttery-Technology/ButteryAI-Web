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
const { chatResult, chatText, extractText, foldOutput, newTurn, overviewText, withRaw } = await import(
  await transpile("../src/services/queryStream.ts", { "./queryFailure": await transpile("../src/services/queryFailure.ts") })
);

const REF = "E-7K3Q-9XDM";
const PROVIDER = "The AI provider had an error. Try again.";
const NOTICE = `${PROVIDER} Reference: ${REF}`;
const CUT_SHORT = "The AI provider had an error, so the response above is partial. Try again.";
const RAW = 'Anthropic API error 400: {"error":{"message":"sk-ant-api03-RAWMARKER"}}';
const STATUS = 'Status:\n- Delete node "node-7" — failed: the node is still serving.';

const failure = (message = PROVIDER) => ({
  code: "internal_error",
  message,
  retryable: true,
  reference: REF,
  clusterID: "9A1B2C3D-4E5F-4061-8728-394A5B6C7D01",
  organizationID: "5D7C0E9A-1B2C-4D3E-8F40-5A6B7C8D9E01",
});
const chunk = (status, text, extra = {}) => ({
  id: "q",
  queryID: "q",
  status,
  processingPercentage: 100,
  nodes: [],
  ...(text === null ? {} : { content: [text] }),
  ...extra,
});
const raw = (text) => ({ raw: text });
const MANAGEMENT = { nodes: [{ accessLevel: "private", id: "local-management", name: "ManagementEngine" }] };
const managed = (status, text, extra = {}) => chunk(status, text, { ...MANAGEMENT, ...extra });
const reasoning = (text) => ({ id: "rs_1", summary: [{ text, type: "summary_text" }], type: "reasoning", content: [{ text, type: "reasoning_text" }], status: "inProgress" });

const fold = (turn, item) => ("raw" in item ? withRaw(turn, item.raw) : foldOutput(turn, item));
const play = (items) => items.reduce(fold, newTurn());
const shows = (items) => {
  const chat = [];
  const overview = [];
  let turn = newTurn();
  for (const item of items) {
    turn = fold(turn, item);
    if (chatText(turn) && chatText(turn) !== chat.at(-1)) chat.push(chatText(turn));
    if (overviewText(turn) && overviewText(turn) !== overview.at(-1)) overview.push(overviewText(turn));
  }
  return { turn, chat, overview };
};

test("reads string and object messages", () => {
  assert.equal(extractText(chunk("completed", "Hello")), "Hello");
  assert.equal(extractText(chunk("completed", { content: [{ type: "text", text: "Hel" }, { type: "text", text: "lo" }] })), "Hello");
  assert.equal(extractText(chunk("completed", { content: [{ type: "refusal", refusal: "No." }] })), "No.");
  assert.equal(extractText(chunk("completed", "")), null);
  assert.equal(extractText(chunk("completed", null)), null);
});

test("reasoning is never text, on either screen", () => {
  const thought = "The user wants node-9 drained, so I should call";
  assert.equal(extractText(chunk("completed", null, { content: [reasoning(thought)] })), null);
  assert.equal(extractText(chunk("completed", null, { content: [reasoning(thought), "Drained node-9."] })), "Drained node-9.");
  const { turn, chat, overview } = shows([
    chunk("inProgress", null, { content: [reasoning(thought)] }),
    chunk("inProgress", "Drained"),
    chunk("completed", null, { content: [reasoning(thought), "Drained node-9."] }),
  ]);
  assert.deepEqual(chat, ["Drained node-9."]);
  assert.deepEqual(overview, ["Drained", "Drained node-9."]);
  assert.equal(chatResult(turn), "Drained node-9.");
});

test("no failure: Chat shows completed text, Overview every text", () => {
  const { turn, chat, overview } = shows([chunk("inProgress", null), chunk("inProgress", "Hel"), chunk("completed", "Hello there")]);
  assert.deepEqual(chat, ["Hello there"]);
  assert.deepEqual(overview, ["Hel", "Hello there"]);
  assert.equal(chatResult(turn), "Hello there");
  assert.equal(turn.failed, false);
});

test("pass-through failure with its trailers keeps the partial answer and the notice", () => {
  const unfinished = `Partial answer\n\n${CUT_SHORT} Reference: ${REF}`;
  const { turn, chat, overview } = shows([
    chunk("inProgress", "Partial answer"),
    chunk("incomplete", unfinished, { failure: failure(CUT_SHORT) }),
    chunk("incomplete", unfinished, { failure: failure(CUT_SHORT), auditTrail: {} }),
    chunk("incomplete", unfinished, { failure: failure(CUT_SHORT), pipelineEvents: [] }),
  ]);
  assert.deepEqual(chat, [unfinished]);
  assert.deepEqual(overview, ["Partial answer", unfinished]);
  assert.equal(chatResult(turn), unfinished);
  assert.equal(turn.failed, true);
});

test("a plan step's failure gives way to the plan's completed summary", () => {
  const summary = 'Plan failed at step 1: Delete node "node-7" failed\n\nCompleted steps: 1/2';
  const stepFailure = `${NOTICE}\n\n${STATUS}`;
  const { turn, chat, overview } = shows([
    chunk("inProgress", 'Deleting node "node-7"…'),
    chunk("completed", stepFailure, { failure: failure() }),
    chunk("inProgress", 'Draining node "node-8"…'),
    chunk("completed", null),
    chunk("completed", summary),
  ]);
  assert.deepEqual(chat, [stepFailure, summary]);
  assert.deepEqual(overview, ['Deleting node "node-7"…', stepFailure, summary]);
  assert.equal(chatResult(turn), summary);
  assert.equal(overviewText(turn), summary);
  assert.equal(turn.failed, true);
});

test("an in-progress chunk, or a completed chunk without text, doesn't replace a failure", () => {
  const turn = play([
    chunk("failed", NOTICE, { failure: failure() }),
    chunk("inProgress", "Still working"),
    chunk("completed", null),
    chunk("completed", ""),
    chunk("incomplete", RAW),
  ]);
  assert.equal(chatText(turn), NOTICE);
  assert.equal(overviewText(turn), NOTICE);
  assert.equal(chatResult(turn), NOTICE);
});

test("the latest failure is the one shown, on both screens", () => {
  const second = "The engine had an error. Try again.";
  const turn = play([chunk("completed", NOTICE, { failure: failure() }), chunk("completed", second, { failure: failure(second) })]);
  assert.equal(chatText(turn), `${second} Reference: ${REF}`);
  assert.equal(overviewText(turn), `${second} Reference: ${REF}`);
});

test("a failure then the Server's trailing error frame, done.error, a dropped connection or an early close keeps the notice", () => {
  const turn = play([chunk("failed", NOTICE, { failure: failure() })]);
  assert.equal(turn.failed, true);
  assert.equal(chatResult(turn), NOTICE);
  assert.equal(overviewText(turn), NOTICE);
});

test("without a failure, an error frame or an early close still fails the turn", () => {
  const turn = play([chunk("inProgress", "Partial"), chunk("completed", "Partial answer")]);
  assert.equal(turn.failed, false);
});

test("raw payloads show only while no failure is the latest word", () => {
  assert.equal(chatText(play([raw("plain text")])), "plain text");
  assert.equal(chatText(play([chunk("incomplete", NOTICE, { failure: failure() }), raw(RAW)])), NOTICE);
  assert.equal(chatText(play([raw("plain text"), chunk("incomplete", NOTICE, { failure: failure() })])), NOTICE);
});

test("a failure chunk's raw content is never shown", () => {
  const { turn, chat, overview } = shows([
    chunk("failed", RAW, { failure: failure() }),
    chunk("incomplete", RAW, { failure: failure() }),
    raw(RAW),
  ]);
  assert.deepEqual(chat, [NOTICE]);
  assert.deepEqual(overview, [NOTICE]);
  assert.equal(chatResult(turn), NOTICE);
});

test("a malformed failure is no failure", () => {
  const turn = play([chunk("completed", "Hello", { failure: { code: "internal_error", retryable: true } })]);
  assert.equal(turn.failed, false);
  assert.equal(chatResult(turn), "Hello");
});

test("the management reply: in-progress text, then a completed chunk without text, is Chat's result", () => {
  const reply = 'Created node "node-9".\n\nStatus:\n- Create node "node-9" — succeeded (verified).';
  const { turn, chat } = shows([
    managed("inProgress", "I'll create node-9."),
    managed("inProgress", null),
    managed("inProgress", 'Created node "node-9".'),
    managed("inProgress", reply),
    managed("inProgress", null),
    managed("completed", null),
  ]);
  assert.deepEqual(chat, []);
  assert.equal(chatResult(turn), reply);
  assert.equal(overviewText(turn), reply);
  assert.equal(turn.failed, false);
});

test("DAIS's own management messages count as management", () => {
  const butteryAI = { nodes: [{ accessLevel: "private", id: "local-management", name: "ButteryAI" }] };
  assert.equal(chatResult(play([chunk("inProgress", "Step 1 of 2: drain node-8", butteryAI), chunk("completed", null, butteryAI)])), "Step 1 of 2: drain node-8");
});

test("only the management engine's in-progress text is ever the reply", () => {
  const node = { nodes: [{ accessLevel: "private", id: "9A1B2C3D-4E5F-4061-8728-394A5B6C7D01", name: "Writer" }] };
  for (const items of [
    [chunk("inProgress", "The", node), chunk("inProgress", " key", node), chunk("inProgress", " insight", node), chunk("completed", null, node)],
    [chunk("inProgress", "The key insight"), chunk("completed", null, MANAGEMENT)],
  ]) {
    const turn = play(items);
    assert.equal(chatResult(turn), "", JSON.stringify(items));
    assert.equal(chatText(turn), null);
  }
});

test("in-progress text is the whole text so far, so the reply is the last one, not a concatenation", () => {
  const turn = play([managed("inProgress", "I'll drain node-8."), managed("inProgress", "Drained node-8."), managed("completed", null)]);
  assert.equal(chatResult(turn), "Drained node-8.");
});

test("an unfinished end without a failure isn't Chat's result: today's engines put raw provider text there", () => {
  const todaysEnd = `Partial\n\n**Something went wrong.** ${RAW}`;
  for (const items of [
    [chunk("inProgress", "Partial"), chunk("incomplete", todaysEnd)],
    [chunk("inProgress", "Partial"), chunk("incomplete", todaysEnd), chunk("completed", null)],
    [managed("inProgress", "Working"), managed("failed", null), managed("completed", null)],
    [chunk("inProgress", "Partial")],
  ]) {
    const turn = play(items);
    assert.equal(chatResult(turn), null, JSON.stringify(items.map((item) => item.status)));
    assert.equal(turn.failed, false);
  }
});

test("a turn that completes with nothing to show has an empty result, not a missing one", () => {
  assert.equal(chatResult(play([chunk("inProgress", null), chunk("completed", null), chunk("completed", null)])), "");
  assert.equal(chatResult(play([managed("inProgress", null), managed("completed", null)])), "");
});

test("a completed answer outranks the closed in-progress text", () => {
  assert.equal(chatResult(play([managed("inProgress", "Hel"), managed("completed", "Hello there"), managed("completed", null)])), "Hello there");
  assert.equal(chatResult(play([managed("inProgress", "Step reply"), managed("completed", null), managed("completed", "Plan finished")])), "Plan finished");
});

test("a failure outranks the closed in-progress text", () => {
  const turn = play([managed("inProgress", "Deleting node-7"), managed("completed", NOTICE, { failure: failure() }), managed("completed", null)]);
  assert.equal(chatResult(turn), NOTICE);
});
