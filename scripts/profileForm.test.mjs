import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const transpile = async (path, imports = {}) => {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  let { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  for (const [specifier, url] of Object.entries(imports)) outputText = outputText.replaceAll(`"${specifier}"`, `"${url}"`);
  return `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`;
};

const lib = await import(await transpile("../src/lib/profileForm.ts", { "./account": await transpile("../src/lib/account.ts") }));
const { COUNTRIES } = await import(await transpile("../src/lib/countries.ts"));

const initial = { name: "Ada", username: "ada", country: "United States", industry: "", purpose: "" };

test("countries list is unique and filterable", () => {
  assert.equal(new Set(COUNTRIES).size, COUNTRIES.length);
  assert.ok(COUNTRIES.includes("United States"));
  assert.ok(COUNTRIES.includes("Canada"));
  assert.ok(COUNTRIES.length > 240);
  assert.deepEqual(lib.filterCountries(COUNTRIES, "  united "), ["United Arab Emirates", "United Kingdom", "United States"]);
  assert.equal(lib.filterCountries(COUNTRIES, "").length, COUNTRIES.length);
  assert.equal(lib.filterCountries(COUNTRIES, "zzzz").length, 0);
});

test("profileChanges sends only changed, trimmed fields", () => {
  assert.deepEqual(lib.profileChanges(initial, initial), {});
  assert.deepEqual(lib.profileChanges(initial, { ...initial, name: " Ada L ", industry: " Tech " }), { name: "Ada L", industry: "Tech" });
  assert.deepEqual(lib.profileChanges(initial, { ...initial, username: " ADA " }), {});
  assert.deepEqual(lib.profileChanges(initial, { ...initial, username: " Ada.L " }), { username: "ada.l" });
  assert.deepEqual(lib.profileChanges({ ...initial, industry: "Tech" }, { ...initial, industry: "" }), { industry: "" });
});

test("username check gating", () => {
  assert.equal(lib.shouldCheckUsername("a", ""), false);
  assert.equal(lib.shouldCheckUsername("ab", ""), true);
  assert.equal(lib.shouldCheckUsername("ada", "ada"), false);
  assert.equal(lib.shouldCheckUsername("a b", ""), false);
  assert.equal(lib.shouldCheckUsername(" AB ", ""), true);
});

test("save gating", () => {
  const idle = { state: "idle" };
  const free = { state: "result", available: true, message: "Username is available" };
  const taken = { state: "result", available: false, message: "Username is already taken" };
  assert.equal(lib.canSaveProfile(initial, initial, idle), false);
  assert.equal(lib.canSaveProfile(initial, { ...initial, name: "Ada L" }, idle), true);
  assert.equal(lib.canSaveProfile(initial, { ...initial, name: " " }, idle), false);
  assert.equal(lib.canSaveProfile(initial, { ...initial, country: "" }, idle), false);
  assert.equal(lib.canSaveProfile(initial, { ...initial, username: "ada2" }, idle), false);
  assert.equal(lib.canSaveProfile(initial, { ...initial, username: "ada2" }, { state: "checking" }), false);
  assert.equal(lib.canSaveProfile(initial, { ...initial, username: "ada2" }, taken), false);
  assert.equal(lib.canSaveProfile(initial, { ...initial, username: "ada2" }, free), true);
  assert.equal(lib.canSaveProfile(initial, { ...initial, username: "" }, idle), false);
});

test("status line and save errors", () => {
  assert.equal(lib.usernameStatusLine("", "ada", { state: "idle" }), null);
  assert.equal(lib.usernameStatusLine("ada", "ada", { state: "idle" }), null);
  assert.deepEqual(lib.usernameStatusLine("a", "ada", { state: "idle" }), { text: "Username must be at least 2 characters", tone: "error" });
  assert.deepEqual(lib.usernameStatusLine("ab", "ada", { state: "checking" }), { text: "Checking availability...", tone: "info" });
  assert.deepEqual(lib.usernameStatusLine("ab", "ada", { state: "result", available: true, message: "Username is available" }), { text: "Username is available", tone: "ok" });
  assert.deepEqual(lib.profileSaveError(409, "Username is already taken"), { field: "username", text: "Username is already taken" });
  assert.deepEqual(lib.profileSaveError(409, ""), { field: "username", text: "Username is already taken" });
  assert.deepEqual(lib.profileSaveError(400, "Name must be between 1 and 255 characters"), { field: "form", text: "Failed to save profile: Name must be between 1 and 255 characters" });
});
