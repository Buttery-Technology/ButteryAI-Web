import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const load = async (path) => {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
};

const { normalizeErrorReference, errorKindLabel } = await load("../src/lib/errorReference.ts");

test("normalizes the forms the Mac accepts", () => {
  for (const typed of ["E-7K3Q-9XDM", "e-7k3q-9xdm", "E7K3Q9XDM", "E-7K3Q9XDM", " E - 7K3Q - 9XDM ", "e7k3q\t9xdm\n"]) {
    assert.equal(normalizeErrorReference(typed), "E-7K3Q-9XDM", typed);
  }
});

test("maps O to 0 and I/L to 1", () => {
  assert.equal(normalizeErrorReference("E-OOII-LLoo"), "E-0011-1100");
});

test("rejects wrong length, prefix, symbols and non-ASCII", () => {
  for (const bad of ["", "E-", "E-7K3Q-9XD", "E-7K3Q-9XDMM", "X-7K3Q-9XDM", "E-7K3Q-9XDU", "E--7K3Q-9XDM", "E-7K3-Q9XDM", "E-7K3Q-9XD\u00c9", "E-7K3Q-9XDM-0000"]) {
    assert.equal(normalizeErrorReference(bad), null, bad);
  }
});

test("labels error kinds", () => {
  assert.equal(errorKindLabel("provider"), "AI provider");
  assert.equal(errorKindLabel("tool"), "Tool");
  assert.equal(errorKindLabel("engine"), "Engine");
});
