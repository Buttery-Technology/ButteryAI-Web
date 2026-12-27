import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { afterEach, test } from "node:test";
import ts from "typescript";

const moduleURL = (source) => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const transpile = async (path, imports = {}) => {
  let { outputText } = ts.transpileModule(await readFile(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  });
  for (const [specifier, url] of Object.entries(imports)) {
    assert.ok(outputText.includes(`"${specifier}"`), `${path} imports ${specifier}`);
    outputText = outputText.replaceAll(`"${specifier}"`, `"${url}"`);
  }
  return moduleURL(outputText);
};
const { requestOrg } = await import(await transpile("../src/lib/orgRequest.ts", { "./teamAccess": await transpile("../src/lib/teamAccess.ts") }));

const originalFetch = globalThis.fetch;
const stub = (handler) => {
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return handler(url, options);
  };
  return calls;
};
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const req = { url: "https://example.test/api/organizations/o/roles", options: { method: "GET", credentials: "include" } };

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("returns parsed data for a 200", async () => {
  const calls = stub(() => json(200, { roles: [] }));
  const result = await requestOrg(req);
  assert.deepEqual(result, { ok: true, status: 200, data: { roles: [] } });
  assert.deepEqual(calls[0], { url: req.url, options: req.options });
});

test("treats 204 as success with no body", async () => {
  stub(() => new Response(null, { status: 204 }));
  const result = await requestOrg({ url: req.url, options: { method: "DELETE" } });
  assert.deepEqual(result, { ok: true, status: 204, data: undefined });
});

test("treats an empty 200 body as success", async () => {
  stub(() => new Response("", { status: 200 }));
  const result = await requestOrg(req);
  assert.equal(result.ok, true);
  assert.equal(result.data, undefined);
});

test("flags unparseable JSON on a 2xx as a bad response", async () => {
  stub(() => new Response("<html>oops</html>", { status: 200 }));
  const result = await requestOrg(req);
  assert.equal(result.ok, false);
  assert.equal(result.status, 200);
  assert.equal(result.kind, "bad-response");
  assert.ok(result.message.length > 0);
});

test("reports a network failure as status 0", async () => {
  stub(() => {
    throw new TypeError("Failed to fetch");
  });
  const result = await requestOrg(req);
  assert.equal(result.ok, false);
  assert.equal(result.status, 0);
  assert.equal(result.kind, "network");
});

test("reads the message from every error envelope", async () => {
  const cases = [
    [400, { error: { message: "Name is required" } }, "Name is required", "invalid"],
    [403, { error: { code: "TIER_LIMIT_EXCEEDED", message: "Seat limit reached" } }, "Seat limit reached", "tier-limit"],
    [429, { error: "Too many requests" }, "Too many requests", "rate-limited"],
    [409, { message: "Already a member" }, "Already a member", "conflict"],
    [403, { reason: "Only the owner can change an administrator role." }, "Only the owner can change an administrator role.", "forbidden"],
  ];
  for (const [status, body, message, kind] of cases) {
    stub(() => json(status, body));
    const result = await requestOrg(req);
    assert.equal(result.ok, false);
    assert.equal(result.status, status);
    assert.equal(result.message, message);
    assert.equal(result.kind, kind);
  }
});

test("exposes the error code", async () => {
  stub(() => json(403, { error: { code: "TIER_LIMIT_EXCEEDED", message: "Seat limit reached" } }));
  const result = await requestOrg(req);
  assert.equal(result.code, "TIER_LIMIT_EXCEEDED");
});

test("falls back to a default message for an unparseable error body", async () => {
  stub(() => new Response("Bad gateway", { status: 502 }));
  const result = await requestOrg(req);
  assert.equal(result.ok, false);
  assert.equal(result.kind, "server");
  assert.ok(result.message.length > 0 && result.message !== "Bad gateway");
  assert.equal(result.code, undefined);
});

test("uses the caller's fallback message when the body has none", async () => {
  stub(() => new Response(null, { status: 404 }));
  const result = await requestOrg(req, { fallback: "No ButteryAI account uses that email." });
  assert.equal(result.message, "No ButteryAI account uses that email.");
  assert.equal(result.kind, "not-found");
});

test("a 404 on the invitations context means the feature is off", async () => {
  stub(() => new Response(null, { status: 404 }));
  const result = await requestOrg(req, { context: "invitations" });
  assert.equal(result.ok, false);
  assert.equal(result.kind, "feature-off");
});

test("a 415 is reported as an invalid request", async () => {
  stub(() => new Response(null, { status: 415 }));
  const result = await requestOrg(req);
  assert.equal(result.kind, "invalid");
});

test("passes the request through untouched", async () => {
  const calls = stub(() => json(200, { success: true }));
  const options = { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}", credentials: "include" };
  await requestOrg({ url: req.url, options });
  assert.equal(calls[0].options, options);
  assert.ok(!JSON.stringify(calls[0].options.headers).toLowerCase().includes("x-buttery-org"));
});
