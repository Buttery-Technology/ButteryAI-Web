import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const load = async (path) => {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
};

const { feedbackWasRecorded, responseKind } = await load("../src/lib/answerFeedback.ts");

test("only an unfindable answer or an unreachable engine leaves the vote unrecorded", () => {
  for (const kind of ["recorded", "savedForYou", "savedAndSentForReview", "companyDisagrees", "learningOff", "notAllowed", "processing"]) {
    assert.equal(feedbackWasRecorded(kind), true, kind);
  }
  assert.equal(feedbackWasRecorded("answerNotFound"), false);
  assert.equal(feedbackWasRecorded("engineUnreachable"), false);
});

test("response kind defaults to recorded when the body is empty or odd", () => {
  assert.equal(responseKind({ kind: "learningOff" }), "learningOff");
  assert.equal(responseKind(undefined), "recorded");
  assert.equal(responseKind({}), "recorded");
  assert.equal(responseKind({ kind: 3 }), "recorded");
});
