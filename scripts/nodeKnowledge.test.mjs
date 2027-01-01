import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/nodeKnowledge.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
const { NODE_KNOWLEDGE_MAX_BYTES, nodeKnowledgeBody, knowledgeItems } =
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
