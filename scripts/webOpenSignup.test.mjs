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
  const hop = pr.indexOf("pendingHop(window.sessionStorage, extraNextOrigins)");
  const leave = pr.indexOf("if (isLoading || leaving) {");
  const onboard = pr.indexOf("if (user?.needsOnboarding");
  assert.ok(hop > 0 && hop < leave && leave < onboard, `${hop} < ${leave} < ${onboard}`);
  assert.match(pr, /const target = takeNext\(window\.sessionStorage, extraNextOrigins\);/);
});

test("a blocked hop shows the Terms retry instead of leaving", async () => {
  const pr = await read("src/app/Helper/ProtectedRoute/ProtectedRoute.tsx");
  assert.match(pr, /hop\?\.blocked/);
  assert.match(pr, /<TermsRetry onRetry=\{retryTerms\} onSignOut=\{signOut\} \/>/);
  assert.ok(pr.indexOf("<TermsRetry") < pr.indexOf("needsOnboarding"));
  const ctx = await read("src/UserContext.tsx");
  assert.match(ctx, /retryTerms/);
  const view = await read("src/app/Helper/ProtectedRoute/TermsRetry.tsx");
  assert.match(view, /Try again/);
  assert.match(view, /INFO_EMAIL/);
});

test("terms acceptance reads the server version", async () => {
  const ctx = await read("src/UserContext.tsx");
  assert.equal(ctx.match(/await acceptTermsOnGoogleReturn\(termsDeps\(\)\)/g)?.length, 1);
  assert.equal(ctx.match(/await retryUnsavedTerms\(termsDeps\(\)\)/g)?.length, 1);
  assert.doesNotMatch(ctx, /void (acceptTermsOnGoogleReturn|retryUnsavedTerms)/);
  assert.doesNotMatch(ctx, /20\d\d-\d\d-\d\d/);
});

test("sign-in pages sync the stored return from next and error", async () => {
  const login = await read("src/app/Login/Login.tsx");
  assert.match(login, /syncNext\(window\.sessionStorage, next, error, extraNextOrigins\)/);
  const form = await read("src/app/Login/Form/Form.tsx");
  assert.match(form, /carriedNext\(/);
});
