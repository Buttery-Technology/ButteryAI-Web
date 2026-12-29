import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

const read = (p) => readFile(new URL(`../${p}`, import.meta.url), "utf8");
const sources = async () => {
  const names = await readdir(new URL("../src", import.meta.url), { recursive: true });
  return Promise.all(names.filter((n) => /\.(ts|tsx)$/.test(n)).map(async (n) => [n, await read(`src/${n}`)]));
};

test("no waitlist surface remains", async () => {
  const REDIRECT = '<Route path="/waiting-list" element={<Navigate to="/login?error=signups_closed" replace />} />';
  for (const [name, text] of await sources()) {
    const rest = name === "App.tsx" ? text.replace(REDIRECT, "") : text;
    assert.doesNotMatch(rest, /waiting-list|WaitingList|CHECK_WAITLIST_APPROVAL|JOIN_WAITLIST|\/waitlist\//, name);
  }
  assert.ok((await read("src/App.tsx")).includes(REDIRECT));
  assert.doesNotMatch(await read("scripts/prerender.mjs"), /waiting-list/);
});

test("Google sign-in carries the Terms line and handoff", async () => {
  const form = await read("src/app/Login/Form/Form.tsx");
  assert.match(form, /I agree to the/);
  assert.match(form, /https:\/\/buttery\.technology\/terms/);
  assert.match(form, /https:\/\/buttery\.technology\/privacy/);
  assert.match(form, /markTermsPending/);
  assert.match(await read("src/App.tsx"), /path="\/signup"/);
});

test("next is consumed before the onboarding redirect", async () => {
  const pr = await read("src/app/Helper/ProtectedRoute/ProtectedRoute.tsx");
  assert.ok(pr.includes("peekNext") && pr.includes("takeNext"));
  assert.ok(pr.indexOf("peekNext") < pr.indexOf("needsOnboarding"));
});

test("terms acceptance reads the server version", async () => {
  const ctx = await read("src/UserContext.tsx");
  assert.match(ctx, /acceptPendingTerms/);
  assert.equal(ctx.match(/await acceptTermsIfPending\(\)/g)?.length, 2);
  assert.doesNotMatch(ctx, /void acceptTermsIfPending/);
  assert.doesNotMatch(ctx, /20\d\d-\d\d-\d\d/);
});

test("sign-in pages sync the stored return from next and error", async () => {
  const login = await read("src/app/Login/Login.tsx");
  assert.match(login, /syncNext\(window\.sessionStorage, next, error, extraNextOrigins\)/);
  const form = await read("src/app/Login/Form/Form.tsx");
  assert.match(form, /carriedNext\(/);
});
