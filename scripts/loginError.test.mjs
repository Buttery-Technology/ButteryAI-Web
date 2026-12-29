import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const source = await readFile(new URL("../src/app/Login/loginError.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const { loginErrorMessage } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

test("loginErrorMessage", () => {
  assert.equal(loginErrorMessage(null), null);
  for (const c of ["missing_params", "invalid_session", "state_mismatch", "unsupported_provider", "auth_failed", "anything_else"]) {
    assert.match(loginErrorMessage(c), /sign-in|sign in/i);
  }
  assert.equal(loginErrorMessage("email_not_verified"), "Your Google email isn't verified yet. Verify it with Google, then try again.");
  assert.equal(loginErrorMessage("signup_limit"), "Sign-ups are full for today. Try again tomorrow.");
  assert.equal(loginErrorMessage("signups_closed"), "Sign-up isn't open yet. Check back soon.");
  assert.doesNotMatch(loginErrorMessage("<script>"), /script/);
});

test("loginErrorMessage ignores inherited object keys", () => {
  for (const c of ["constructor", "toString", "__proto__"]) {
    assert.match(loginErrorMessage(c), /sign-in/i);
  }
});
