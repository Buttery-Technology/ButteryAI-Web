import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const transpile = async (path) => {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return outputText;
};
const dataURL = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;

const auditURL = dataURL(await transpile("../src/lib/auditMetadata.ts"));
const lib = await import(auditURL);
const chatList = await import(dataURL((await transpile("../src/lib/chatList.ts")).replace('"./auditMetadata"', JSON.stringify(auditURL))));

const entry = (extra = {}) => ({ id: "e1", timestamp: 0, source: "Router", content: "Picked nodes", type: "intermediate", ...extra });
const history = (...entries) => JSON.stringify(entries);

test("no record means no bar", () => {
  assert.equal(lib.parseAuditMetadata(undefined), null);
  assert.equal(lib.parseAuditMetadata({}), null);
  assert.equal(lib.parseAuditMetadata({ queryId: "x" }), null);
  assert.equal(lib.parseAuditMetadata({ hasTrail: "false" }), null);
  assert.equal(lib.parseAuditMetadata({ value: "", trust: "high" }), null);
});

test("scores parse from the Mac's string fields and from numbers", () => {
  assert.deepEqual(lib.parseAuditMetadata({ value: "0.87", trust: "0.9", accuracy: "0.5", confidence: "0.25", hasTrail: "true" }), {
    value: 0.87,
    trust: 0.9,
    accuracy: 0.5,
    confidence: 0.25,
    hasTrail: true,
    streamHistory: [],
    permissionGrantCount: 0,
  });
  assert.equal(lib.parseAuditMetadata({ trust: 0.5 }).trust, 0.5);
  assert.equal(lib.parseAuditMetadata({ value: "1e-1" }).value, 0.1);
  assert.equal(lib.parseAuditMetadata({ value: " 0.5", trust: "0.4" }).value, undefined);
});

test("hasTrail takes a bool or the string true, and infers only when the flag is missing", () => {
  const trail = JSON.stringify({ keywords: [], nodes: [] });
  assert.equal(lib.parseAuditMetadata({ hasTrail: true }).hasTrail, true);
  assert.equal(lib.parseAuditMetadata({ value: "0.5", hasTrail: "yes" }).hasTrail, false);
  assert.equal(lib.parseAuditMetadata({ auditTrail: trail }).hasTrail, true);
  assert.equal(lib.parseAuditMetadata({ streamHistory: history(entry()) }).hasTrail, true);
  assert.equal(lib.parseAuditMetadata({ auditTrail: trail, hasTrail: "false" }).hasTrail, false);
  assert.equal(lib.parseAuditMetadata({ auditTrail: trail, hasTrail: false }).hasTrail, false);
});

test("bad JSON keeps the record but drops the trail and history", () => {
  const info = lib.parseAuditMetadata({ auditTrail: "{bad", streamHistory: "[oops" });
  assert.deepEqual(info, { hasTrail: false, streamHistory: [], permissionGrantCount: 0 });
  assert.equal(lib.parseAuditMetadata({ auditTrail: JSON.stringify({ nodes: [] }) }).trail, undefined);
});

test("permission count is a whole number or zero", () => {
  assert.equal(lib.parseAuditMetadata({ value: "0.5", permissionGrantCount: "3" }).permissionGrantCount, 3);
  assert.equal(lib.parseAuditMetadata({ value: "0.5", permissionGrantCount: "x" }).permissionGrantCount, 0);
  assert.equal(lib.permissionCountHelp(1), "1 permission remembered");
  assert.equal(lib.permissionCountHelp(4), "4 permissions remembered");
});

test("trail keeps steps in grid order, drops retired fields, and never copies the model context", () => {
  const trail = lib.parseAuditMetadata({
    hasTrail: "true",
    auditTrail: JSON.stringify({
      entryQuery: "What changed?",
      keywords: [{ text: "billing", color: "blue" }, { text: "" }, { color: "red" }],
      context: { modelName: "secret-model", modelOwner: "vendor" },
      outputSummary: "Two changes",
      nodes: [
        { id: "b", row: 1, column: 1, title: "Output", subtitle: "Node A", status: "passed", fields: [{ label: "Accuracy", value: "90%" }, { label: "Access", value: "Local" }] },
        { id: "a", row: 0, column: 0, title: "Query", status: "info", fields: [] },
        { id: "c", row: 1, column: 0, title: "Routing", status: "odd", fields: [{ label: "Truthfulness", value: "x" }, { label: "Audit", value: "y" }] },
        { id: "d", row: 2, column: 0, status: "passed" },
      ],
    }),
  }).trail;
  assert.deepEqual(trail.steps.map((step) => step.id), ["a", "c", "b"]);
  assert.deepEqual(trail.steps[2].fields, [{ label: "Access", value: "Local" }]);
  assert.deepEqual(trail.steps[1].fields, []);
  assert.equal(trail.steps[1].status, "info");
  assert.deepEqual(trail.keywords, ["billing"]);
  assert.equal(trail.entryQuery, "What changed?");
  assert.equal("context" in trail, false);
  assert.equal(JSON.stringify(trail).includes("secret-model"), false);
});

test("history keeps only the fields the web shows", () => {
  const [row] = lib.parseAuditMetadata({
    streamHistory: history(
      entry({
        stage: "nodeOutputReceived",
        executionRole: "node",
        timestamp: 789,
        tokenUsage: { inputTokens: 1200, outputTokens: 300, model: "secret-model" },
        metadata: { costCategory: "local", elapsed: "2.1s", status: "completed", model: "secret-model", contentPreview: "hidden" },
      }),
    ),
  }).streamHistory;
  assert.equal(row.inputTokens, 1200);
  assert.equal(row.outputTokens, 300);
  assert.equal(row.costCategory, "local");
  assert.equal(row.timestamp, 789);
  assert.equal(JSON.stringify(row).includes("secret-model"), false);
  assert.equal(JSON.stringify(row).includes("hidden"), false);
  const [legacy] = lib.parseStreamHistory([entry({ metadata: { inputTokens: "40", outputTokens: "abc" } })]);
  assert.equal(legacy.inputTokens, 40);
  assert.equal(legacy.outputTokens, 0);
});

test("old-build history wording is relabeled the way the Mac does", () => {
  const [assurance, mgmt, single, compare, sourceCheck] = lib.parseStreamHistory([
    entry({ stage: "outputAssurance", content: "Checked: truthfulness 82%" }),
    entry({ stage: "managementProcessing", content: "Planning, zero data retention" }),
    entry({ stage: "verification", content: "Response verified", metadata: { confidence: "1.00" } }),
    entry({ stage: "verification", content: "Agreement 0.9", metadata: { verified: "true" } }),
    entry({ stage: "verification", content: "Sources found", metadata: { reasoningDetails: "grounding.ok" } }),
  ]);
  assert.equal(assurance.content, "Checked: wording scored");
  assert.equal(mgmt.content, "Planning");
  assert.equal(single.content, "Older build: node answer check");
  assert.equal(compare.content, "Node answers compared (high overlap)");
  assert.equal(sourceCheck.content, "Sources found");
});

test("percent truncates like Swift's Int(Float * 100) and formats one decimal only when needed", () => {
  assert.equal(lib.scorePercent(0.749), 74);
  assert.equal(lib.scorePercent(0.9), 90);
  assert.equal(lib.scorePercent(0.875), 87);
  assert.equal(lib.formatPercent(0.57), "57%");
  assert.equal(lib.formatPercent(0.875), "87.5%");
  assert.equal(lib.formatPercent(0.123), "12.3%");
});

test("tiers cut at 90, 75 and 50", () => {
  assert.deepEqual([90, 89, 75, 74, 50, 49, 0].map(lib.scoreTier), ["excellent", "good", "good", "moderate", "moderate", "low", "low"]);
  assert.equal(lib.TIER_LABELS.low, "Needs Improvement");
});

test("the bar shows Value first, then Trust", () => {
  assert.deepEqual(lib.displayScore({ value: 0.4, trust: 0.9 }), { metric: "value", score: 0.4 });
  assert.deepEqual(lib.displayScore({ trust: 0.9 }), { metric: "trust", score: 0.9 });
  assert.equal(lib.displayScore({}), null);
  assert.deepEqual(lib.availableMetrics({ trust: 0.9 }), ["trust"]);
  assert.deepEqual(lib.availableMetrics({ value: 0, trust: 0.9 }), ["value", "trust"]);
  assert.equal(lib.interpretation("trust", "low"), "Check the key claims against trusted sources before acting on them.");
});

test("stage and role badges match the Mac", () => {
  const parse = (extra) => lib.parseStreamHistory([entry(extra)])[0];
  assert.equal(lib.stageBadge(parse({ stage: "nodesSelected" })), "ROUTING");
  assert.equal(lib.stageBadge(parse({ stage: "contextEnrichment" })), "KNOWLEDGE");
  assert.equal(lib.stageBadge(parse({ stage: "budgetApproaching" })), "BUDGETAPPROACHING");
  assert.equal(lib.stageBadge(parse({ stage: "nodeOutputReceived", metadata: { status: "failed" } })), "NODE FAILED");
  assert.equal(lib.stageBadge(parse({ stage: "nodeOutputReceived", metadata: { status: "completed" } })), "NODE OUTPUT");
  assert.equal(lib.stageBadge(parse({ stage: "nodeOutputReceived", metadata: { stage: "grounding-check", status: "failed" } })), "SOURCE CHECK");
  assert.equal(lib.stageBadge(parse({})), undefined);
  assert.equal(lib.roleBadge(parse({ executionRole: "verifier" })), "SCORER");
  assert.equal(lib.roleBadge(parse({ executionRole: "toolExecutor" })), "TOOL EXEC");
  assert.equal(lib.roleBadge(parse({ executionRole: "somethingNew" })), undefined);
  const grounding = parse({ stage: "outputAssurance", source: "grounding-check", executionRole: "verifier" });
  assert.equal(lib.roleBadge(grounding), undefined);
  assert.equal(lib.sourceTitle(grounding), "ButteryAI");
});

test("recorded text shows only when every step ran on a named model", () => {
  const rows = (...categories) => lib.parseStreamHistory(categories.map((costCategory, i) => entry({ id: `e${i}`, metadata: costCategory ? { costCategory } : {} })));
  assert.equal(lib.showsRecordedText([]), false);
  assert.equal(lib.showsRecordedText(rows(undefined)), false);
  assert.equal(lib.showsRecordedText(rows("local", "userProvided", undefined)), true);
  assert.equal(lib.showsRecordedText(rows("local", "platform")), false);
});

test("history totals count real API calls and take time from the last final output", () => {
  const rows = lib.parseStreamHistory([
    entry({ id: "a", tokenUsage: { inputTokens: 1000, outputTokens: 200 } }),
    entry({ id: "b", stage: "managementOutputReceived", tokenUsage: { inputTokens: 500, outputTokens: 50 } }),
    entry({ id: "c", stage: "finalOutput", tokenUsage: { inputTokens: 9, outputTokens: 9 }, metadata: { elapsed: "1.0s" } }),
    entry({ id: "d", metadata: { outputTokens: "30" } }),
    entry({ id: "e", stage: "finalOutput", metadata: { elapsed: "3.4s" } }),
  ]);
  assert.deepEqual(lib.historySummary(rows), { input: 1000, output: 230, total: 1230, apiCalls: 2, elapsed: "3.4s" });
  assert.deepEqual(lib.historySummary([]), { input: 0, output: 0, total: 0, apiCalls: 0 });
  assert.equal(lib.apiCallLabel(1), "1 API call");
  assert.equal(lib.apiCallLabel(2), "2 API calls");
  assert.deepEqual([999, 1000, 1500000].map(lib.formatTokenCount), ["999", "1.0k", "1.5M"]);
});

test("Swift dates count from 2001", () => {
  assert.equal(lib.swiftDate(0).toISOString(), "2001-01-01T00:00:00.000Z");
  assert.equal(lib.swiftDate(undefined), undefined);
});

test("the visual trail needs a question or steps; history needs entries", () => {
  const withTrail = (trail, extra = {}) => lib.parseAuditMetadata({ hasTrail: "true", auditTrail: JSON.stringify({ keywords: [], nodes: [], ...trail }), ...extra });
  assert.equal(lib.hasVisualTrail(withTrail({ entryQuery: "Hi" })), true);
  assert.equal(lib.hasVisualTrail(withTrail({ nodes: [{ id: "n", row: 0, column: 0, title: "Query", status: "info", fields: [] }] })), true);
  assert.equal(lib.hasVisualTrail(withTrail({})), false);
  assert.equal(lib.hasVisualTrail(withTrail({ entryQuery: "Hi" }, { hasTrail: "false" })), false);
  const fromHistory = withTrail({}, { streamHistory: history(entry({ stage: "querySubmitted", metadata: { queryText: "From history" } })) });
  assert.equal(lib.auditQuestion(fromHistory), "From history");
  assert.equal(lib.hasVisualTrail(fromHistory), true);
  assert.equal(lib.canShowHistory(fromHistory), true);
  assert.equal(lib.canShowHistory(withTrail({})), false);
});

test("chat entries carry the record only on replies that have one", () => {
  const audit = { value: "0.8", hasTrail: "false" };
  assert.deepEqual(chatList.chatEntryFromMessage({ id: "m1", content: "Hi", authorType: "user", authorID: "u", metadata: audit }), { sender: "user", text: "Hi", id: "m1" });
  assert.deepEqual(chatList.chatEntryFromMessage({ id: "m2", content: "Yo", authorType: "cluster", authorID: "c", metadata: {} }), { sender: "ai", text: "Yo", id: "m2" });
  assert.deepEqual(chatList.chatEntryFromMessage({ id: "m3", content: "Yo", authorType: "cluster", authorID: "c", metadata: audit }).audit, {
    value: 0.8,
    hasTrail: false,
    streamHistory: [],
    permissionGrantCount: 0,
  });
});
