import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const load = async (path) => {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
};

const { splitList, noteCreateBody, noteUpdateBody, noteDraftError, draftFromItem } = await load("../src/lib/knowledge.ts");

const draft = { name: " Pricing ", body: " Pro is $75 ", access: "internal", categories: "sales, Sales, ,pricing", tags: "", domain: " " };

test("splitList trims, drops blanks and case-dupes", () => {
  assert.deepEqual(splitList("sales, Sales, ,pricing"), ["sales", "pricing"]);
  assert.deepEqual(splitList(""), []);
});

test("note create body matches the Mac's add-note shape", () => {
  assert.deepEqual(noteCreateBody(draft), {
    name: "Pricing", description: "Pro is $75", categories: ["sales", "pricing"], topics: [], subTopics: [], tags: [],
    underlyingDataType: "document", access: "internal",
  });
  assert.equal(noteCreateBody({ ...draft, domain: "engineering" }).domain, "engineering");
});

test("validation", () => {
  assert.equal(noteDraftError({ name: " ", body: "x" }), "Name must be between 1 and 255 characters.");
  assert.equal(noteDraftError({ name: "a".repeat(256), body: "x" }), "Name must be between 1 and 255 characters.");
  assert.equal(noteDraftError({ name: "a", body: " " }), "Add the note text.");
  assert.equal(noteDraftError({ name: "a", body: "b" }), null);
});

test("update body sends only changed fields", () => {
  const item = { id: "k", name: "Pricing", description: "Pro is $75", categories: ["sales", "pricing"], tags: [], access: "internal", topics: [], subTopics: [] };
  assert.deepEqual(noteUpdateBody(item, draft), {});
  assert.deepEqual(noteUpdateBody(item, { ...draft, access: "restricted", tags: "q4" }), { access: "restricted", tags: ["q4"] });
  assert.deepEqual(noteUpdateBody({ ...item, domain: "sales" }, draft), { domain: "" });
});

test("draft prefers the extracted text", () => {
  const item = { name: "n", description: "d", extractedText: "full", access: "public", categories: ["a", "b"], tags: [], domain: undefined };
  assert.deepEqual(draftFromItem(item), { name: "n", body: "full", access: "public", categories: "a, b", tags: "", domain: "" });
});
