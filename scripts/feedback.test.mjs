import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const load = async (path) => {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
};

const { feedbackBody, feedbackOutcomeMessage, feedbackFailureKind } = await load("../src/lib/feedback.ts");

const ids = { queryID: "q", conversationID: "c" };

test("thumbs up sends only the verdict", () => {
  assert.deepEqual(feedbackBody({ ...ids, positive: true, comment: "x", reason: "wrong" }), { ...ids, source: "thumbs", verdict: "positive" });
});

test("thumbs down with a correction becomes a correction", () => {
  assert.deepEqual(feedbackBody({ ...ids, positive: false, reason: "wrong", comment: " meh ", correction: " 42 " }), {
    ...ids, source: "thumbs", verdict: "correction", reason: "wrong", text: "meh", correctionText: "42",
  });
});

test("an empty correction downgrades to negative", () => {
  assert.deepEqual(feedbackBody({ ...ids, positive: false, correction: "   " }), { ...ids, source: "thumbs", verdict: "negative" });
});

test("text is capped at the server limits", () => {
  const body = feedbackBody({ ...ids, positive: false, comment: "a".repeat(2500), correction: "b".repeat(4500) });
  assert.equal(body.text.length, 2000);
  assert.equal(body.correctionText.length, 4000);
});

test("outcome copy and failure mapping", () => {
  assert.equal(feedbackOutcomeMessage("savedForYou"), "Saved. Your future answers will use your correction.");
  assert.equal(feedbackOutcomeMessage("somethingNew"), "Thanks for the feedback.");
  assert.equal(feedbackOutcomeMessage("constructor"), "Thanks for the feedback.");
  assert.equal(feedbackFailureKind(404), "answerNotFound");
  assert.equal(feedbackFailureKind(403), "answerNotFound");
  assert.equal(feedbackFailureKind(500), "engineUnreachable");
  assert.equal(feedbackFailureKind(0), "engineUnreachable");
});
