import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const { outputText } = ts.transpileModule(await readFile(new URL("../src/app/Dashboard/Chat/utils.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const { savedMessages, withoutEmptyAIMessage } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

test("a cluster turn with an answer saves the user's message and the answer", () => {
  assert.deepEqual(savedMessages("How many nodes?", "Three."), [
    { content: "How many nodes?", authorType: "user" },
    { content: "Three.", authorType: "cluster" },
  ]);
});

test("a cluster turn that completed with nothing to show keeps its bubble and saves only the user's message", () => {
  assert.deepEqual(savedMessages("Drain node-9", ""), [{ content: "Drain node-9", authorType: "user" }]);
});

test("a cluster turn that ended unfinished saves nothing, so Chat drops the empty bubble and shows its error", () => {
  assert.equal(savedMessages("Drain node-9", null), null);
  const messages = [
    { sender: "user", text: "Drain node-9" },
    { sender: "ai", text: "" },
  ];
  assert.deepEqual(withoutEmptyAIMessage(messages, 1), [{ sender: "user", text: "Drain node-9" }]);
  const streamed = [messages[0], { sender: "ai", text: "Partial" }];
  assert.equal(withoutEmptyAIMessage(streamed, 1), streamed);
});
