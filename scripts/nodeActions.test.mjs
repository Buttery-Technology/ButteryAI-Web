import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const { outputText } = ts.transpileModule(await readFile(new URL("../src/lib/nodeActions.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const { visibleNodeActions } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

const action = (id, order, actionType = "api") => ({
  id,
  label: id,
  icon: "bolt",
  order,
  actionType,
  actionTarget: `/nodes/1/${id}`,
});

test("hides the server actions the web cannot perform", () => {
  const shown = visibleNodeActions([action("powerCycle", 1, "confirm"), action("diagnostics", 2, "navigate"), action("share", 3, "sheet")]);
  assert.deepEqual(shown, []);
});

test("hides every sheet action", () => {
  assert.deepEqual(visibleNodeActions([action("export", 1, "sheet")]), []);
});

test("keeps api, confirm, navigate and external actions", () => {
  const actions = [action("restart", 1, "api"), action("wipe", 2, "confirm"), action("logs", 3, "navigate"), action("docs", 4, "external")];
  assert.deepEqual(
    visibleNodeActions(actions).map((a) => a.id),
    ["restart", "wipe", "logs", "docs"],
  );
});

test("sorts by order ascending without reordering the input", () => {
  const input = [action("c", 3), action("a", 1), action("b", 2)];
  const result = visibleNodeActions(input);
  assert.deepEqual(result.map((a) => a.id), ["a", "b", "c"]);
  assert.deepEqual(input.map((a) => a.id), ["c", "a", "b"]);
});

test("returns an empty list for no actions", () => {
  assert.deepEqual(visibleNodeActions([]), []);
});
