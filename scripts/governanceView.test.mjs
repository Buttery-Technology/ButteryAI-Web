import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const load = async (path) => {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
};

const lib = await load("../src/lib/governanceView.ts");

test("approvals summary pluralises on the total", () => {
  assert.equal(lib.approvalsSummary(1, 1), "1 of 1 pending request");
  assert.equal(lib.approvalsSummary(3, 7), "3 of 7 pending requests");
});

test("resource title joins tool and action and keeps the target apart", () => {
  assert.deepEqual(lib.approvalResource({ tool: "shell", action: "git push", target: " main " }), { title: "shell · git push", target: "main" });
  assert.deepEqual(lib.approvalResource({ tool: "shell", action: "ls" }), { title: "shell · ls" });
});

test("requester label marks the signed-in user", () => {
  assert.equal(lib.requesterLabel("ABCDEF12-0000", "abcdef12-0000"), "You");
  assert.equal(lib.requesterLabel("abcdef12-3456-7890", "other"), "abcdef12");
});

test("requested-by text covers one name, one anonymous, and many", () => {
  assert.equal(lib.requestedByText(["Sam"], 1), "Requested by Sam");
  assert.equal(lib.requestedByText([], 1), "Requested by 1 person");
  assert.equal(lib.requestedByText(["Sam", "Pat"], 2), "Requested by 2 people: Sam, Pat");
  assert.equal(lib.requestedByText(["Sam", "Pat"], 6), "Requested by 6 people: Sam, Pat");
  assert.equal(lib.requestedByText([], 3), "Requested by 3 people");
  assert.equal(lib.requestedByText([], 0), "");
});

test("decision bodies carry text only for the edited decisions", () => {
  assert.deepEqual(lib.reviewDecisionBody("approve", "ignored"), { decision: "approve" });
  assert.deepEqual(lib.reviewDecisionBody("reject"), { decision: "reject" });
  assert.deepEqual(lib.reviewDecisionBody("keep"), { decision: "keep" });
  assert.deepEqual(lib.reviewDecisionBody("approveEdited", "  fixed  "), { decision: "approveEdited", editedText: "fixed" });
  assert.deepEqual(lib.reviewDecisionBody("replace", "new"), { decision: "replace", editedText: "new" });
});

test("editor seeds from the claim or the first correction", () => {
  const review = { claim: "claim", correctionTexts: ["fix one", "fix two"] };
  assert.equal(lib.reviewEditorSeed(review, "approveEdited"), "claim");
  assert.equal(lib.reviewEditorSeed(review, "replace"), "fix one");
  assert.equal(lib.reviewEditorSeed({ claim: "c", correctionTexts: [] }, "replace"), "");
});

test("replace needs a dispute with company knowledge", () => {
  assert.equal(lib.canReplace({ kind: "dispute", companyKnowledge: { id: "1", name: "n", contentExcerpt: "" } }), true);
  assert.equal(lib.canReplace({ kind: "dispute" }), false);
  assert.equal(lib.canReplace({ kind: "newFact" }), false);
});
