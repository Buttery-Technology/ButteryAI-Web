import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/nodeKnowledge.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
const { NODE_KNOWLEDGE_MAX_BYTES, nodeKnowledgeBody, knowledgeItems, uploadInOrder, uploadRetryMessage } =
  await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

const entry = { name: " Handbook ", description: "Support answers", dataType: "document" };

test("node upload body carries every key the server requires", () => {
  assert.deepEqual(nodeKnowledgeBody(entry, "aGk="), {
    name: "Handbook", description: "Support answers", categories: [], topics: [], subTopics: [], tags: [],
    underlyingDataType: "document", access: "internal", underlyingData: "aGk=",
  });
});

test("node upload name is cut to 255 characters", () => {
  assert.equal(nodeKnowledgeBody({ ...entry, name: "a".repeat(300) }, "").name.length, 255);
});

test("node knowledge list reads items", () => {
  const item = { knowledgeID: "k" };
  assert.deepEqual(knowledgeItems({ items: [item], total: 1 }), [item]);
  assert.deepEqual(knowledgeItems({}), []);
});

test("the largest accepted file still fits the server request limit", () => {
  const base64 = Buffer.alloc(NODE_KNOWLEDGE_MAX_BYTES).toString("base64");
  const body = JSON.stringify(nodeKnowledgeBody({ ...entry, description: "d".repeat(20_000) }, base64));
  assert.ok(Buffer.byteLength(body) < 2 * 1024 * 1024);
});

test("uploads stop at the first failure and report how many were added", async () => {
  const tried = [];
  const added = await uploadInOrder(["a", "b", "c"], async (x) => (tried.push(x), x !== "b"));
  assert.equal(added, 1);
  assert.deepEqual(tried, ["a", "b"]);
});

test("every upload succeeding reports them all", async () => {
  assert.equal(await uploadInOrder(["a", "b", "c"], async () => true), 3);
  assert.equal(await uploadInOrder([], async () => true), 0);
});

test("an upload that throws counts as a failure at that file", async () => {
  const added = await uploadInOrder(["a", "b", "c"], async (x) => {
    if (x === "c") throw new Error("read failed");
    return true;
  });
  assert.equal(added, 2);
});

test("the retry message says what was added and what is left", () => {
  assert.equal(uploadRetryMessage(1, 3), "Added 1 of 3 files. Try again to add the other 2.");
  assert.equal(uploadRetryMessage(2, 3), "Added 2 of 3 files. Try again to add the last one.");
  assert.equal(uploadRetryMessage(0, 3), "Couldn’t add your files. Try again.");
  assert.equal(uploadRetryMessage(0, 1), "Couldn’t add your file. Try again.");
});
