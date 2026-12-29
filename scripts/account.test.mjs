import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const load = async (path) => {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
};

const { usernameError, normalizeUsername, canConfirmDelete, workspaceInviteError } = await load("../src/lib/account.ts");

test("username rules mirror the server", () => {
  assert.equal(normalizeUsername("  Jo.Smith "), "jo.smith");
  assert.equal(usernameError(""), null);
  assert.equal(usernameError("a"), "Username must be at least 2 characters");
  assert.equal(usernameError("a".repeat(31)), "Username must be 30 characters or fewer");
  assert.equal(usernameError("jo smith"), "Username can only contain letters, numbers, dots, hyphens, and underscores");
  assert.equal(usernameError("Jo_Smith-1.x"), null);
});

test("delete confirmation needs the exact word", () => {
  assert.equal(canConfirmDelete(" DELETE "), true);
  assert.equal(canConfirmDelete("delete"), false);
});

test("invite errors", () => {
  assert.equal(workspaceInviteError(404, ""), "Invalid invite code.");
  assert.equal(workspaceInviteError(410, "This invite has expired."), "This invite has expired.");
  assert.equal(workspaceInviteError(409, ""), "You are already a member of this cluster.");
});
