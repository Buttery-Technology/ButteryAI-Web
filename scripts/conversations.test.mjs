import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const load = async (path) => {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
};

const { conversationTitle, filterConversations, queryIDOf } = await load("../src/lib/conversations.ts");

test("sealed and blank titles get placeholders", () => {
  assert.equal(conversationTitle({ title: "", sealed: "unreadable" }), "Private conversation");
  assert.equal(conversationTitle({ title: "  " }), "New Chat");
  assert.equal(conversationTitle({ title: " Q3 plan " }), "Q3 plan");
});

test("search matches title or preview, case-insensitively, and skips sealed rows", () => {
  const rows = [
    { id: "a", title: "Budget review", preview: { text: "numbers", authorType: "user" } },
    { id: "b", title: "Hiring", preview: { text: "Budget for roles", authorType: "user" } },
    { id: "c", title: "", sealed: "unreadable" },
  ];
  assert.deepEqual(filterConversations(rows, "BUDGET").map((r) => r.id), ["a", "b"]);
  assert.deepEqual(filterConversations(rows, "  ").map((r) => r.id), ["a", "b", "c"]);
  assert.deepEqual(filterConversations(rows, "zzz"), []);
});

test("reads the query id from message metadata", () => {
  assert.equal(queryIDOf({ queryId: "q1" }), "q1");
  assert.equal(queryIDOf({ queryID: "q2" }), "q2");
  assert.equal(queryIDOf({ queryId: "" }), null);
  assert.equal(queryIDOf({ queryId: 4 }), null);
  assert.equal(queryIDOf(undefined), null);
});
