import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/signInHandoff.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const mod = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
const { safeNext, rememberNext, peekNext, takeNext, syncNext, carriedNext, pendingHop, markTermsPending, acceptTermsOnGoogleReturn, retryUnsavedTerms, NEXT_KEY, TERMS_PENDING_KEY } = mod;

const store = () => {
  const m = new Map();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};

const ACCEPT = [
  "https://marketplace.butteryai.com/systems/code-reviewer?x=1#r",
  "https://marketplace.butteryai.com/",
  "https://www.butteryai.com/download",
  "https://marketplace.butteryai.com:443/me",
];
const REJECT = [
  null, undefined, "", "/systems/x", "//marketplace.butteryai.com/x", "marketplace.butteryai.com/x",
  "https://marketplace.butteryai.com.evil.com/x", "https://evil.com/?https://marketplace.butteryai.com/",
  "https://marketplace.butteryai.com@evil.com/", "https://evil.com@marketplace.butteryai.com/",
  "https://marketplace.butteryai.com%2f@evil.com/", "https://marketplace.butteryai.com:8443/x",
  "http://marketplace.butteryai.com/x", "javascript:alert(1)", "data:text/html,x",
  "https://marketplace.butteryai.com//evil.com", "https://marketplace.butteryai.com/\\evil.com",
  "https://marketplace.butteryai.com/\tx", "https://marketplace.butteryai.com/\nx", "https://marketplace.butteryai.com/ x",
  "https://butteryai.com/x", "https://sub.marketplace.butteryai.com/x", "https://marketplace.butteryai.com/" + "a".repeat(2100),
];

test("safeNext accepts only allowlisted https origins", () => {
  for (const raw of ACCEPT) assert.equal(safeNext(raw), new URL(raw).href, raw);
  assert.equal(safeNext("https://MARKETPLACE.butteryai.com/x"), "https://marketplace.butteryai.com/x");
});

test("safeNext rejects look-alikes and malformed values", () => {
  for (const raw of REJECT) assert.equal(safeNext(raw), null, String(raw).slice(0, 80));
});

test("extra origins are honored only when passed", () => {
  const extra = ["http://localhost:5174"];
  assert.equal(safeNext("http://localhost:5174/systems/x", extra), "http://localhost:5174/systems/x");
  assert.equal(safeNext("http://localhost:5174/systems/x"), null);
  assert.equal(safeNext("http://localhost:5174.evil.com/", extra), null);
});

test("rememberNext stores safe values and clears unsafe ones", () => {
  const s = store();
  rememberNext(s, "https://marketplace.butteryai.com/me");
  assert.equal(s.getItem(NEXT_KEY), "https://marketplace.butteryai.com/me");
  rememberNext(s, "https://evil.com/");
  assert.equal(s.getItem(NEXT_KEY), null);
});

test("takeNext returns once and re-validates tampered storage", () => {
  const s = store();
  rememberNext(s, "https://www.butteryai.com/download");
  assert.equal(peekNext(s), "https://www.butteryai.com/download");
  assert.equal(takeNext(s), "https://www.butteryai.com/download");
  assert.equal(takeNext(s), null);
  s.setItem(NEXT_KEY, "https://evil.com/");
  assert.equal(peekNext(s), null);
  assert.equal(takeNext(s), null);
  assert.equal(s.getItem(NEXT_KEY), null);
});

test("acceptTermsOnGoogleReturn posts the current version only when flagged", async () => {
  const s = store();
  const calls = [];
  const deps = {
    store: s,
    getStatus: async () => ({ currentVersion: "2026-12-22" }),
    accept: async (v) => (calls.push(v), true),
  };
  assert.equal(await acceptTermsOnGoogleReturn(deps), false);
  assert.equal(await retryUnsavedTerms(deps), false);
  assert.deepEqual(calls, []);
  markTermsPending(s);
  assert.equal(await retryUnsavedTerms(deps), false);
  assert.deepEqual(calls, []);
  assert.equal(await acceptTermsOnGoogleReturn(deps), true);
  assert.deepEqual(calls, ["2026-12-22"]);
  assert.equal(s.getItem(TERMS_PENDING_KEY), null);
});

test("a failed save leaves the flag only for Try again, which skips when already accepted", async () => {
  const s = store();
  const accepted = { store: s, getStatus: async () => ({ currentVersion: "v", acceptedVersion: "v" }), accept: async () => false };
  markTermsPending(s);
  assert.equal(await acceptTermsOnGoogleReturn({ store: s, getStatus: async () => { throw new Error("x"); }, accept: async () => true }), false);
  assert.equal(s.getItem(TERMS_PENDING_KEY), "unsaved");
  assert.equal(await acceptTermsOnGoogleReturn(accepted), false);
  assert.equal(s.getItem(TERMS_PENDING_KEY), "unsaved");
  assert.equal(await retryUnsavedTerms(accepted), true);
  assert.equal(s.getItem(TERMS_PENDING_KEY), null);
  markTermsPending(s);
  assert.equal(await acceptTermsOnGoogleReturn({ store: s, getStatus: async () => ({ currentVersion: "v" }), accept: async () => false }), false);
  assert.equal(s.getItem(TERMS_PENDING_KEY), "unsaved");
});

test("a later plain sign-in in the same tab does not return to an abandoned marketplace page", () => {
  const s = store();
  syncNext(s, "https://marketplace.butteryai.com/systems/x", null);
  assert.equal(peekNext(s), "https://marketplace.butteryai.com/systems/x");
  syncNext(s, null, null);
  assert.equal(takeNext(s), null);
});

test("a server error redirect keeps the return and cross links carry it", () => {
  const s = store();
  syncNext(s, "https://marketplace.butteryai.com/systems/x", null);
  syncNext(s, null, "auth_failed");
  assert.equal(peekNext(s), "https://marketplace.butteryai.com/systems/x");
  assert.equal(carriedNext(s, null, "auth_failed"), "https://marketplace.butteryai.com/systems/x");
  assert.equal(carriedNext(s, "https://www.butteryai.com/download", null), "https://www.butteryai.com/download");
  assert.equal(carriedNext(s, null, null), null);
  s.setItem(NEXT_KEY, "https://evil.com/");
  assert.equal(carriedNext(s, null, "auth_failed"), null);
});

test("acceptTermsOnGoogleReturn retries once, re-reading the status before posting again", async () => {
  const s = store();
  markTermsPending(s);
  let reads = 0;
  const posts = [];
  const flakyStatus = {
    store: s,
    getStatus: async () => {
      reads += 1;
      if (reads === 1) throw new Error("blip");
      return { currentVersion: "v" };
    },
    accept: async (v) => (posts.push(v), true),
  };
  assert.equal(await acceptTermsOnGoogleReturn(flakyStatus), true);
  assert.equal(reads, 2);
  assert.deepEqual(posts, ["v"]);
  assert.equal(s.getItem(TERMS_PENDING_KEY), null);

  markTermsPending(s);
  let accepted;
  const lostResponse = {
    store: s,
    getStatus: async () => ({ currentVersion: "v", acceptedVersion: accepted }),
    accept: async (v) => ((accepted = v), false),
  };
  assert.equal(await acceptTermsOnGoogleReturn(lostResponse), true);
  assert.equal(s.getItem(TERMS_PENDING_KEY), null);

  markTermsPending(s);
  let calls = 0;
  assert.equal(await acceptTermsOnGoogleReturn({ store: s, getStatus: async () => { calls += 1; throw new Error("down"); }, accept: async () => true }), false);
  assert.equal(calls, 2);
  assert.equal(s.getItem(TERMS_PENDING_KEY), "unsaved");
});

test("the return hop is held while Terms acceptance is unsaved", async () => {
  const s = store();
  assert.equal(pendingHop(s), null);
  rememberNext(s, "https://marketplace.butteryai.com/systems/x");
  assert.deepEqual(pendingHop(s), { target: "https://marketplace.butteryai.com/systems/x", blocked: false });
  markTermsPending(s);
  assert.deepEqual(pendingHop(s), { target: "https://marketplace.butteryai.com/systems/x", blocked: false });
  await acceptTermsOnGoogleReturn({ store: s, getStatus: async () => { throw new Error("down"); }, accept: async () => true });
  assert.deepEqual(pendingHop(s), { target: "https://marketplace.butteryai.com/systems/x", blocked: true });
  assert.equal(s.getItem(NEXT_KEY), "https://marketplace.butteryai.com/systems/x");
});
