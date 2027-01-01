import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/planGate.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
const { planGate } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

const plan = (...keys) => ({ ok: true, status: 200, data: { entitlements: keys.map((key) => ({ key })) } });

for (const key of ["knowledge.create", "conversation.sync"]) {
  test(`plan gate for ${key}`, () => {
    assert.equal(planGate(null, key), "loading");
    assert.equal(planGate({ ok: false, status: 500, kind: "server", message: "x" }, key), "allowed");
    assert.equal(planGate({ ok: true, status: 200, data: undefined }, key), "allowed");
    assert.equal(planGate(plan("chat"), key), "upgrade");
    assert.equal(planGate(plan("chat", key), key), "allowed");
  });
}
