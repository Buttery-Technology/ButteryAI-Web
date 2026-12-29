import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const load = async (path) => {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
};

const lib = await load("../src/lib/pagedList.ts");

test("merge keeps order and drops duplicate ids", () => {
  const merged = lib.mergeByID([{ id: "a" }, { id: "b" }], [{ id: "b" }, { id: "c" }]);
  assert.deepEqual(merged.map((i) => i.id), ["a", "b", "c"]);
});

test("remove and replace touch only the matching id", () => {
  assert.deepEqual(lib.removeByID([{ id: "a" }, { id: "b" }], "a"), [{ id: "b" }]);
  assert.deepEqual(lib.replaceByID([{ id: "a", v: 1 }, { id: "b", v: 1 }], { id: "b", v: 2 }), [{ id: "a", v: 1 }, { id: "b", v: 2 }]);
});

test("load more shows only while total exceeds loaded", () => {
  assert.equal(lib.hasMore(50, 51), true);
  assert.equal(lib.hasMore(51, 51), false);
});

test("reload limit covers what is loaded, capped at 200", () => {
  assert.equal(lib.reloadLimit(0), 50);
  assert.equal(lib.reloadLimit(120), 120);
  assert.equal(lib.reloadLimit(500), 200);
});
