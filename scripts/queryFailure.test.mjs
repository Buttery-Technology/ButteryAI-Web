import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/services/queryFailure.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const { queryFailure, shownFailure } = await import(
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
const noticeOf = (output) => queryFailure(output)?.notice ?? null;
const FAILURE = { notice: NOTICE, reference: REF };
const NO_LOCAL_MODEL =
  "Can't process this query: the management engine is set to local mode, but no on-device model is loaded (model file missing). " +
  `Reference: ${REF}\n\nPick one:\n•   Configure a local GGUF model in cluster settings (Models → Pick local model) and let it finish loading.`;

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
  assert.deepEqual(queryFailure(DACOM_FIXTURE), FAILURE);
});

test("accepts what DaCom's decoder accepts", () => {
  const { clusterID, organizationID } = DACOM_FIXTURE.failure;
  assert.deepEqual(queryFailure(withFailure(base)), { notice: MESSAGE, reference: null });
  assert.equal(noticeOf(withFailure({ ...base, code: "a_future_code", retryable: false })), MESSAGE);
  assert.deepEqual(
    queryFailure(withFailure({ ...base, reference: REF, clusterID: clusterID.toLowerCase(), organizationID: organizationID.toLowerCase() })),
    FAILURE,
  );
  assert.equal(noticeOf(withFailure({ ...base, reference: null, clusterID: null, organizationID: null })), MESSAGE);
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
    assert.equal(queryFailure(withFailure(failure)), null, JSON.stringify(failure));
  }
  for (const output of [{ status: "completed", content: ["hi"] }, null, "{\"failure\":{}}", []]) {
    assert.equal(queryFailure(output), null, JSON.stringify(output));
  }
});

test("drops a reference that isn't canonical, as DaCom's decoder does", () => {
  for (const reference of ["e-7k3q-9xdm", `${REF}\nINFO forged line`, "E-7K3Q9XDM", "", `Reference: ${REF}`, "E-7K3Q-9XDO", "E-7K3Q-9XDU"]) {
    assert.deepEqual(queryFailure(withFailure({ ...base, reference })), { notice: MESSAGE, reference: null }, JSON.stringify(reference));
  }
  assert.deepEqual(queryFailure(withFailure({ ...base, reference: "E-0123-4567" })), {
    notice: `${MESSAGE} Reference: E-0123-4567`,
    reference: "E-0123-4567",
  });
});

test("rejects an empty message, which DaCom's decoder accepts", () => {
  assert.equal(queryFailure(withFailure({ ...base, message: "" })), null);
  assert.equal(queryFailure(withFailure({ ...base, message: "", reference: REF })), null);
});

test("keeps the content when it contains the notice", () => {
  assert.equal(shownFailure(NOTICE, FAILURE), NOTICE);
  const cutShort = { notice: CUT_SHORT, reference: REF };
  assert.equal(shownFailure(`Partial answer\n\n${CUT_SHORT}`, cutShort), `Partial answer\n\n${CUT_SHORT}`);
  assert.equal(shownFailure(`${NOTICE}\n\n${STATUS}`, FAILURE), `${NOTICE}\n\n${STATUS}`);
  const bare = { notice: MESSAGE, reference: null };
  assert.equal(shownFailure(`${MESSAGE}\n\n${STATUS}`, bare), `${MESSAGE}\n\n${STATUS}`);
});

test("keeps the content when it carries the failure's own reference", () => {
  assert.equal(shownFailure(NO_LOCAL_MODEL, FAILURE), NO_LOCAL_MODEL);
});

test("keeps DAIS's no-local-model guidance when the failure's message is its first line, with or without a reference", () => {
  const line = "Can't process this query: the management engine is set to local mode, but no on-device model is loaded.";
  const steps =
    "\n\nPick one:\n•   Configure a local GGUF model in cluster settings (Models → Pick local model) and let it finish loading.\n" +
    "•   Set `ANTHROPIC_API_KEY` (or other supported provider key) in your environment AND switch the management engine to remote mode in cluster settings.\n";
  for (const reference of [REF, null]) {
    const guidance = reference === null ? `${line}${steps}` : `${line} Reference: ${reference}${steps}`;
    const output = { status: "completed", content: [guidance], failure: { ...base, message: line, reference } };
    assert.equal(shownFailure(guidance, queryFailure(output)), guidance, String(reference));
  }
});

test("shows the notice when the content doesn't contain it", () => {
  for (const content of [null, "", RAW, NOTICE.replace(REF, "E-0000-0000"), MESSAGE, NO_LOCAL_MODEL.replace(REF, "E-0000-0000"), `${RAW} ${REF}`]) {
    assert.equal(shownFailure(content, FAILURE), NOTICE, JSON.stringify(content));
  }
  assert.equal(shownFailure(NO_LOCAL_MODEL, { notice: MESSAGE, reference: null }), MESSAGE);
});
