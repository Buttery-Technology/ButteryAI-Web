import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const load = async (path) => {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
};

const { pickWorkspace, sameWorkspaceID, workspaceNodes } = await load("../src/lib/workspaceSelection.ts");

const list = [
  { clusterID: "AAAA-1", name: "Mine", nodes: [] },
  { clusterID: "BBBB-2", name: "Team", nodes: [] },
];

test("keeps a stored workspace that is still listed, whatever its case", () => {
  assert.deepEqual(pickWorkspace(list, "bbbb-2", "AAAA-1"), { selectedID: "BBBB-2", lost: false });
});

test("falls back to the default when nothing is stored", () => {
  assert.deepEqual(pickWorkspace(list, null, "AAAA-1"), { selectedID: "AAAA-1", lost: false });
  assert.deepEqual(pickWorkspace(list, undefined, "BBBB-2"), { selectedID: "BBBB-2", lost: false });
});

test("marks a stored workspace that is gone as lost and falls back", () => {
  assert.deepEqual(pickWorkspace(list, "CCCC-3", "AAAA-1"), { selectedID: "AAAA-1", lost: true });
});

test("uses the first listed workspace when the default is unknown or unlisted", () => {
  assert.deepEqual(pickWorkspace(list, null, undefined), { selectedID: "AAAA-1", lost: false });
  assert.deepEqual(pickWorkspace(list, null, "ZZZZ-9"), { selectedID: "AAAA-1", lost: false });
});

test("keeps the default id when the list is empty", () => {
  assert.deepEqual(pickWorkspace([], null, "AAAA-1"), { selectedID: "AAAA-1", lost: false });
  assert.deepEqual(pickWorkspace([], "BBBB-2", undefined), { selectedID: undefined, lost: true });
});

test("compares ids case-insensitively and rejects blanks", () => {
  assert.equal(sameWorkspaceID("abc", "ABC"), true);
  assert.equal(sameWorkspaceID("", ""), false);
  assert.equal(sameWorkspaceID(undefined, "abc"), false);
});

test("maps team nodes to tiles with no grade yet", () => {
  const [tile] = workspaceNodes([{ id: "n1", name: "Shared" }]);
  assert.equal(tile.isOnline, false);
  assert.equal(tile.grade.overallScore.status, "undefined");
  assert.equal(workspaceNodes([{ id: "n2", name: "On", isOnline: true }])[0].isOnline, true);
});

test("keeps a team node's real grade", () => {
  const rated = { value: 0.82, status: "defined" };
  const grade = { overallScore: rated, trust: rated, bias: rated, accuracy: rated };
  assert.deepEqual(workspaceNodes([{ id: "n3", name: "Graded", grade }])[0].grade, grade);
});
