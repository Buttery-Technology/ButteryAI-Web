import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/nodeDelete.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const lib = await import(`data:text/javascript;base64,${Buffer.from(js).toString("base64")}`);

test("title uses curly quotes", () => {
  assert.equal(lib.deleteNodeTitle("Studio"), "Delete \u201CStudio\u201D?");
});

test("confirm message", () => {
  assert.equal(lib.DELETE_NODE_MESSAGE, "This removes the node from this workspace.");
});

test("failure text includes the server message", () => {
  assert.equal(lib.deleteNodeFailure("Studio"), "Couldn\u2019t delete \u201CStudio\u201D");
  assert.equal(lib.deleteNodeError("Studio", "Node not found."), "Couldn\u2019t delete \u201CStudio\u201D: Node not found.");
  assert.equal(lib.deleteNodeError("Studio", "  "), "Couldn\u2019t delete \u201CStudio\u201D");
});
