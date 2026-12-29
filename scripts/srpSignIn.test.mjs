import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { afterEach, test } from "node:test";
import ts from "typescript";

const moduleURL = (source) => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const transpile = async (path, replacements = {}) => {
  let { outputText } = ts.transpileModule(await readFile(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  });
  for (const [from, to] of Object.entries(replacements)) {
    assert.ok(outputText.includes(from), `${path} contains ${from}`);
    outputText = outputText.replaceAll(from, to);
  }
  return moduleURL(outputText);
};

const calls = { proof: [], verify: [] };
const srpStub = moduleURL(`
  export const calls = globalThis.__srpCalls;
  export function generateClientKeys() { return { publicKey: "A-hex", privateKey: "a-hex" }; }
  export async function computeClientProof(...args) { calls.proof.push(args); return { proof: "M1-hex", sharedSecret: "K-hex" }; }
  export async function verifyServerProof(...args) { calls.verify.push(args); return args[3] === "M2-good"; }
`);
globalThis.__srpCalls = calls;

const teamAccessURL = await transpile("../src/lib/teamAccess.ts");
const apiURL = await transpile("../src/api.ts", {
  "import.meta.env.VITE_API_URL": "undefined",
  '"./lib/teamAccess"': `"${teamAccessURL}"`,
});
const { srpSignIn } = await import(
  await transpile("../src/lib/srpSignIn.ts", { '"./srp"': `"${srpStub}"`, '"../api"': `"${apiURL}"` })
);

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
  calls.proof.length = 0;
  calls.verify.length = 0;
});

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const serve = (responses) => {
  const requests = [];
  globalThis.fetch = async (url, init) => {
    requests.push({ url, init, body: JSON.parse(init.body) });
    return responses.shift();
  };
  return requests;
};

const USER = { id: "u1", name: "Ada", email: "ada@example.com" };

test("sends the Server's SRP field names and reads its reply fields", async () => {
  const requests = serve([
    json(200, { serverPublicKey: "B-hex", salt: "s-hex" }),
    json(200, { serverProof: "M2-good", user: USER }),
  ]);

  const user = await srpSignIn("ada@example.com", "pw");

  assert.deepEqual(user, USER);
  assert.equal(requests[0].url, "/api/srp/login");
  assert.deepEqual(requests[0].body, { email: "ada@example.com", clientPublicKey: "A-hex" });
  assert.equal(requests[0].init.credentials, "include");
  assert.equal(requests[1].url, "/api/srp/verify");
  assert.deepEqual(requests[1].body, { clientProof: "M1-hex" });
  assert.equal(requests[1].init.credentials, "include");
  assert.deepEqual(calls.proof[0], ["a-hex", "A-hex", "B-hex", "s-hex", "ada@example.com", "pw"]);
  assert.deepEqual(calls.verify[0], ["A-hex", "M1-hex", "K-hex", "M2-good"]);
});

test("rejects a reply whose server proof does not verify", async () => {
  serve([json(200, { serverPublicKey: "B-hex", salt: "s-hex" }), json(200, { serverProof: "M2-bad", user: USER })]);
  await assert.rejects(srpSignIn("ada@example.com", "pw"), /Server verification failed/);
});

test("reports a failed login step and never sends a proof", async () => {
  const requests = serve([json(400, { reason: "Invalid email or password." })]);
  await assert.rejects(srpSignIn("ada@example.com", "pw"), /Invalid email or password/);
  assert.equal(requests.length, 1);
  assert.equal(calls.proof.length, 0);
});

test("reports a failed verify step", async () => {
  serve([json(200, { serverPublicKey: "B-hex", salt: "s-hex" }), json(401, {})]);
  await assert.rejects(srpSignIn("ada@example.com", "pw"), /Authentication failed/);
});
