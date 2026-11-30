import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/services/queryFailure.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const { failureText, shownFailure } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);

const REF = "E-7K3Q-9XDM";
const MESSAGE = "The AI provider had an error. Try again.";
const NOTICE = `${MESSAGE} Reference: ${REF}`;
const CUT_SHORT = `The AI provider had an error, so the response above is partial. Try again. Reference: ${REF}`;
const STATUS = 'Status:\n- Delete node "node-7" — succeeded (verified).\n- Delete node "node-8" — blocked: approval denied.';
const RAW = 'Anthropic API error 400: {"error":{"message":"sk-ant-api03-RAWMARKER"}}';
const base = { code: "internal_error", message: MESSAGE, retryable: true };
const withFailure = (failure) => ({ status: "incomplete", content: [NOTICE], failure });

// DaCom 1.19.0 Tests/DaComTests/Fixtures/error-detail-v1/query-output.failure.json
const DACOM_FIXTURE = {
  id: "output-6F1C2A0E",
  queryID: "6F1C2A0E-3B4D-4E5F-8A9B-0C1D2E3F4A01",
  startTimestamp: 815842800,
  endTimestamp: 815842804.5,
  status: "incomplete",
  processingPercentage: 100,
  content: ["The AI provider had an error. Try again. Reference: E-7K3Q-9XDM"],
  nodes: [
    {
      accessLevel: "open",
      id: "node-writer",
      name: "Writer",
      status: "incomplete",
      processError: "The AI provider had an error. Try again. Reference: E-7K3Q-9XDM",
    },
  ],
  toolActionSummary: "edit_file|/srv/app/main.swift|1 change",
  failure: {
    code: "internal_error",
    message: "The AI provider had an error. Try again.",
    retryable: true,
    reference: "E-7K3Q-9XDM",
    clusterID: "9A1B2C3D-4E5F-4061-8728-394A5B6C7D01",
    organizationID: "5D7C0E9A-1B2C-4D3E-8F40-5A6B7C8D9E01",
  },
};

test("decodes DaCom's failure fixture", () => {
  assert.equal(failureText(DACOM_FIXTURE), NOTICE);
});

test("accepts what DaCom's decoder accepts", () => {
  const { clusterID, organizationID } = DACOM_FIXTURE.failure;
  assert.equal(failureText(withFailure(base)), MESSAGE);
  assert.equal(failureText(withFailure({ ...base, code: "a_future_code", retryable: false })), MESSAGE);
  assert.equal(
    failureText(withFailure({ ...base, reference: REF, clusterID: clusterID.toLowerCase(), organizationID: organizationID.toLowerCase() })),
    NOTICE,
  );
  assert.equal(failureText(withFailure({ ...base, reference: null, clusterID: null, organizationID: null })), MESSAGE);
});

test("ignores a malformed failure, as DaCom's decoder does", () => {
  for (const failure of [
    { code: 5 },
    "The AI provider had an error.",
    { code: "internal_error", retryable: true },
    { code: "internal_error", message: "m", retryable: "yes" },
    { code: "internal_error", message: "m", retryable: true, clusterID: "not-a-uuid" },
    [],
    { ...base, organizationID: 7 },
    { ...base, reference: 7 },
    null,
  ]) {
    assert.equal(failureText(withFailure(failure)), null, JSON.stringify(failure));
  }
  for (const output of [{ status: "completed", content: ["hi"] }, null, "{\"failure\":{}}", []]) {
    assert.equal(failureText(output), null, JSON.stringify(output));
  }
});

test("drops a reference that isn't canonical, as DaCom's decoder does", () => {
  for (const reference of ["e-7k3q-9xdm", `${REF}\nINFO forged line`, "E-7K3Q9XDM", "", `Reference: ${REF}`, "E-7K3Q-9XDO", "E-7K3Q-9XDU"]) {
    assert.equal(failureText(withFailure({ ...base, reference })), MESSAGE, JSON.stringify(reference));
  }
  assert.equal(failureText(withFailure({ ...base, reference: "E-0123-4567" })), `${MESSAGE} Reference: E-0123-4567`);
});

test("rejects an empty message, which DaCom's decoder accepts", () => {
  assert.equal(failureText(withFailure({ ...base, message: "" })), null);
  assert.equal(failureText(withFailure({ ...base, message: "", reference: REF })), null);
});

test("keeps the content when it contains the notice", () => {
  assert.equal(shownFailure(NOTICE, NOTICE), NOTICE);
  assert.equal(shownFailure(`Partial answer\n\n${CUT_SHORT}`, CUT_SHORT), `Partial answer\n\n${CUT_SHORT}`);
  assert.equal(shownFailure(`${NOTICE}\n\n${STATUS}`, NOTICE), `${NOTICE}\n\n${STATUS}`);
});

test("shows the notice when the content doesn't contain it", () => {
  for (const content of [null, "", RAW, NOTICE.replace(REF, "E-0000-0000"), MESSAGE]) {
    assert.equal(shownFailure(content, NOTICE), NOTICE, JSON.stringify(content));
  }
});
