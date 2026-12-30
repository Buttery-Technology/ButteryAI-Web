export type AuditMetric = "value" | "trust";
export type ScoreTier = "excellent" | "good" | "moderate" | "low";
export type StepStatus = "passed" | "warning" | "info";

export interface AuditField {
  label: string;
  value: string;
}

export interface AuditStep {
  id: string;
  row: number;
  column: number;
  title: string;
  subtitle?: string;
  fields: AuditField[];
  trust?: number;
  value?: number;
  status: StepStatus;
}

export interface AuditTrailRecord {
  entryQuery?: string;
  keywords: string[];
  steps: AuditStep[];
  outputSummary?: string;
  outputValue?: number;
  outputTrust?: number;
}

export interface HistoryEntry {
  id: string;
  timestamp?: number;
  source: string;
  content: string;
  type: string;
  stage?: string;
  executionRole?: string;
  inputTokens: number;
  outputTokens: number;
  costCategory?: string;
  elapsed?: string;
  status?: string;
  queryText?: string;
  sourceCheck: boolean;
  groundingEvent: boolean;
}

export interface AuditInfo {
  value?: number;
  trust?: number;
  accuracy?: number;
  confidence?: number;
  hasTrail: boolean;
  trail?: AuditTrailRecord;
  streamHistory: HistoryEntry[];
  permissionGrantCount: number;
}

export const LEARN_MORE_URL = "https://butteryai.com/evaluation-metrics";
export const HIDDEN_DETAILS_NOTE = "Step details are hidden for replies that ran on ButteryAI Cloud.";
export const EMPTY_TRAIL_TITLE = "Audit scores";
export const EMPTY_TRAIL_MESSAGE = "No detailed audit trail was saved for this reply.";

const SWIFT_EPOCH_OFFSET = 978307200;
const FLOAT_TEXT = /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/;
const INT_TEXT = /^[+-]?\d+$/;
const NAMED_CATEGORIES = new Set(["userProvided", "local"]);
const RETIRED_FIELD_LABELS = new Set(["Audit", "Accuracy", "Truthfulness"]);
const GROUNDING_SOURCE = "grounding-check";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return undefined;
}

function float(value: unknown): number | undefined {
  const raw = text(value);
  if (raw === undefined || !FLOAT_TEXT.test(raw)) return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function integer(value: unknown): number | undefined {
  const raw = text(value);
  return raw !== undefined && INT_TEXT.test(raw) ? Number(raw) : undefined;
}

function number(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function decodeJSON(raw: string | undefined): unknown {
  if (raw === undefined) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function parseStep(raw: unknown, index: number): AuditStep | null {
  if (!isRecord(raw) || typeof raw.title !== "string") return null;
  const fields = Array.isArray(raw.fields)
    ? raw.fields.flatMap((field): AuditField[] =>
        isRecord(field) && typeof field.label === "string" && typeof field.value === "string" && !RETIRED_FIELD_LABELS.has(field.label)
          ? [{ label: field.label, value: field.value }]
          : [],
      )
    : [];
  const status = raw.status === "passed" || raw.status === "warning" ? raw.status : "info";
  return {
    id: typeof raw.id === "string" ? raw.id : `step-${index}`,
    row: number(raw.row) ?? index,
    column: number(raw.column) ?? 0,
    title: raw.title,
    subtitle: optionalString(raw.subtitle),
    fields,
    trust: number(raw.trust),
    value: number(raw.value),
    status,
  };
}

export function parseAuditTrail(raw: unknown): AuditTrailRecord | undefined {
  if (!isRecord(raw) || !Array.isArray(raw.nodes) || !Array.isArray(raw.keywords)) return undefined;
  const steps = raw.nodes
    .map(parseStep)
    .filter((step): step is AuditStep => step !== null)
    .sort((a, b) => a.row - b.row || a.column - b.column);
  const keywords = raw.keywords.flatMap((keyword) => (isRecord(keyword) && typeof keyword.text === "string" && keyword.text ? [keyword.text] : []));
  return {
    entryQuery: optionalString(raw.entryQuery),
    keywords,
    steps,
    outputSummary: optionalString(raw.outputSummary),
    outputValue: number(raw.outputValue),
    outputTrust: number(raw.outputTrust),
  };
}

function relabeledContent(content: string, stage: string | undefined, meta: (key: string) => string | undefined, sourceCheck: boolean): string {
  switch (stage) {
    case "verification":
      if (sourceCheck) return content;
      if (meta("confidence") === "1.00" && (content === "Response verified" || content === "Response verification failed")) {
        return "Older build: node answer check";
      }
      return meta("verified") === "true" ? "Node answers compared (high overlap)" : "Node answers compared (low overlap)";
    case "managementProcessing":
      return content.replace(/,?\s*zero data retention/gi, "");
    case "outputAssurance":
      return content.replace(/: truthfulness \d+%$/i, ": wording scored");
    default:
      return content;
  }
}

function parseHistoryEntry(raw: unknown, index: number): HistoryEntry | null {
  if (!isRecord(raw)) return null;
  const metadata = isRecord(raw.metadata) ? raw.metadata : {};
  const meta = (key: string) => optionalString(metadata[key]);
  const usage = isRecord(raw.tokenUsage) ? raw.tokenUsage : undefined;
  const stage = optionalString(raw.stage);
  const source = optionalString(raw.source) ?? "";
  const groundingEvent = stage === "outputAssurance" && source === GROUNDING_SOURCE;
  const sourceCheck =
    groundingEvent ||
    (stage === "verification" && (meta("reasoningDetails") ?? "").startsWith("grounding.")) ||
    (stage === "nodeOutputReceived" && meta("stage") === GROUNDING_SOURCE);
  return {
    id: typeof raw.id === "string" ? raw.id : `entry-${index}`,
    timestamp: number(raw.timestamp),
    source,
    content: relabeledContent(optionalString(raw.content) ?? "", stage, meta, sourceCheck),
    type: optionalString(raw.type) ?? "intermediate",
    stage,
    executionRole: optionalString(raw.executionRole),
    inputTokens: usage ? number(usage.inputTokens) ?? 0 : integer(meta("inputTokens")) ?? 0,
    outputTokens: usage ? number(usage.outputTokens) ?? 0 : integer(meta("outputTokens")) ?? 0,
    costCategory: meta("costCategory"),
    elapsed: meta("elapsed"),
    status: meta("status"),
    queryText: meta("queryText"),
    sourceCheck,
    groundingEvent,
  };
}

export function parseStreamHistory(raw: unknown): HistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(parseHistoryEntry).filter((entry): entry is HistoryEntry => entry !== null);
}

export function parseAuditMetadata(metadata: Record<string, unknown> | undefined): AuditInfo | null {
  if (!metadata) return null;
  const value = float(metadata.value);
  const trust = float(metadata.trust);
  const accuracy = float(metadata.accuracy);
  const flag = metadata.hasTrail;
  const hasTrail = flag === true || (typeof flag !== "boolean" && text(flag) === "true");
  const hasAnyData =
    value !== undefined || trust !== undefined || accuracy !== undefined || hasTrail || metadata.streamHistory !== undefined || metadata.auditTrail !== undefined;
  if (!hasAnyData) return null;

  const trail = parseAuditTrail(decodeJSON(text(metadata.auditTrail)));
  const streamHistory = parseStreamHistory(decodeJSON(text(metadata.streamHistory)));
  const legacyTrail = metadata.hasTrail === undefined && (trail !== undefined || streamHistory.length > 0);
  const info: AuditInfo = {
    hasTrail: hasTrail || legacyTrail,
    streamHistory,
    permissionGrantCount: Math.max(0, integer(metadata.permissionGrantCount) ?? 0),
  };
  if (value !== undefined) info.value = value;
  if (trust !== undefined) info.trust = trust;
  if (accuracy !== undefined) info.accuracy = accuracy;
  const confidence = float(metadata.confidence);
  if (confidence !== undefined) info.confidence = confidence;
  if (trail) info.trail = trail;
  return info;
}

function floatPercent(score: number): number {
  return Math.fround(Math.fround(score) * 100);
}

export function scorePercent(score: number): number {
  return Math.trunc(floatPercent(score));
}

export function formatPercent(score: number): string {
  const pct = floatPercent(score);
  return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1)}%`;
}

export function scoreTier(percent: number): ScoreTier {
  if (percent >= 90) return "excellent";
  if (percent >= 75) return "good";
  if (percent >= 50) return "moderate";
  return "low";
}

export const TIER_LABELS: Record<ScoreTier, string> = {
  excellent: "Excellent",
  good: "Good",
  moderate: "Moderate",
  low: "Needs Improvement",
};

export const METRIC_NAMES: Record<AuditMetric, string> = { value: "Value", trust: "Trust" };

export const METRIC_DESCRIPTIONS: Record<AuditMetric, string> = {
  value: "Measures how well the response addresses your request, considering relevance, clarity, usefulness, and task completion.",
  trust: "Estimates how reliable the response is based on available evidence, source history, and verification results.",
};

const INTERPRETATIONS: Record<AuditMetric, Record<ScoreTier, string>> = {
  value: {
    excellent: "A high Value score suggests a clear, useful response that closely matches your request.",
    good: "The response likely covers most of your request. Check for missing details.",
    moderate: "The response may address only part of your request.",
    low: "The response may need more work to meet your goal.",
  },
  trust: {
    excellent: "This response earned a high reliability rating. Review the evidence for important decisions.",
    good: "The response appears reliable overall. Check any details you plan to act on.",
    moderate: "Some details may need confirmation from another source.",
    low: "Check the key claims against trusted sources before acting on them.",
  },
};

export const IMPROVEMENT_TIPS: Record<AuditMetric, string[]> = {
  value: ["Describe the result you need and any constraints.", "Ask for an example or the missing steps."],
  trust: ["Ask for sources or a check of the result.", "Compare key claims with a trusted document."],
};

export function interpretation(metric: AuditMetric, tier: ScoreTier): string {
  return INTERPRETATIONS[metric][tier];
}

export function displayScore(audit: Pick<AuditInfo, "value" | "trust">): { metric: AuditMetric; score: number } | null {
  if (audit.value !== undefined) return { metric: "value", score: audit.value };
  if (audit.trust !== undefined) return { metric: "trust", score: audit.trust };
  return null;
}

export function availableMetrics(audit: Pick<AuditInfo, "value" | "trust">): AuditMetric[] {
  const metrics: AuditMetric[] = [];
  if (audit.value !== undefined) metrics.push("value");
  if (audit.trust !== undefined) metrics.push("trust");
  return metrics;
}

export function metricScore(audit: Pick<AuditInfo, "value" | "trust">, metric: AuditMetric): number {
  return (metric === "value" ? audit.value : audit.trust) ?? 0;
}

export function permissionCountHelp(count: number): string {
  return `${count} permission${count === 1 ? "" : "s"} remembered`;
}

export function auditQuestion(audit: Pick<AuditInfo, "trail" | "streamHistory">): string {
  const query = audit.trail?.entryQuery;
  if (query) return query;
  return audit.streamHistory.find((entry) => entry.stage === "querySubmitted")?.queryText ?? "";
}

export function hasVisualTrail(audit: AuditInfo): boolean {
  return audit.hasTrail && (auditQuestion(audit) !== "" || (audit.trail?.steps.length ?? 0) > 0);
}

export function canShowHistory(audit: AuditInfo): boolean {
  return audit.hasTrail && audit.streamHistory.length > 0;
}

export function showsRecordedText(history: HistoryEntry[]): boolean {
  const categories = history.flatMap((entry) => (entry.costCategory === undefined ? [] : [entry.costCategory]));
  return categories.length > 0 && categories.every((category) => NAMED_CATEGORIES.has(category));
}

const STAGE_LABELS: Record<string, string> = {
  querySubmitted: "QUERY",
  queryContext: "CONTEXT",
  queryReceived: "RECEIVED",
  analysisComplete: "ANALYSIS",
  nodesSelected: "ROUTING",
  knowledgeExtracted: "KNOWLEDGE",
  contextEnrichment: "KNOWLEDGE",
  querySentToNodes: "DISPATCHED",
  nodeProcessing: "PROCESSING",
  nodeOutputReceived: "NODE OUTPUT",
  nodeError: "NODE ERROR",
  allNodesResponded: "ALL RESPONDED",
  aggregationStarted: "AGGREGATING",
  outputAssurance: "ASSURANCE",
  aggregationComplete: "SYNTHESIZED",
  reasoning: "THINKING",
  topicShift: "TOPIC SHIFT",
  verification: "NODE AGREEMENT",
  finalOutput: "FINAL OUTPUT",
  managementProcessing: "MGMT PROCESSING",
  managementOutputReceived: "MGMT OUTPUT",
  managementToolIteration: "MGMT TOOL",
  managementActionCompleted: "MGMT ACTION",
  dialogueJudged: "DIALOGUE JUDGE",
  toolExecutionStarted: "TOOL",
  toolExecutionCompleted: "TOOL DONE",
  cacheHit: "CACHE HIT",
};

const ROLE_LABELS: Record<string, string> = {
  management: "MANAGEMENT",
  node: "NODE",
  aggregator: "AGGREGATOR",
  dialogueJudge: "JUDGE",
  planner: "PLANNER",
  router: "ROUTER",
  toolExecutor: "TOOL EXEC",
  knowledge: "KNOWLEDGE",
  cache: "CACHE",
  verifier: "SCORER",
  engine: "ENGINE",
};

const UNSUCCESSFUL_NODE_STATUSES = new Set(["failed", "incomplete", "cancelled"]);

export function stageBadge(entry: HistoryEntry): string | undefined {
  if (!entry.stage) return undefined;
  if (entry.sourceCheck) return "SOURCE CHECK";
  if (entry.stage === "nodeOutputReceived" && entry.status && UNSUCCESSFUL_NODE_STATUSES.has(entry.status)) {
    return `NODE ${entry.status.toUpperCase()}`;
  }
  return STAGE_LABELS[entry.stage] ?? entry.stage.toUpperCase();
}

export function roleBadge(entry: HistoryEntry): string | undefined {
  if (!entry.executionRole || entry.groundingEvent) return undefined;
  return ROLE_LABELS[entry.executionRole];
}

export function sourceTitle(entry: HistoryEntry): string {
  return entry.groundingEvent ? "ButteryAI" : entry.source;
}

function isCountableCall(entry: HistoryEntry): boolean {
  if (entry.inputTokens <= 0 && entry.outputTokens <= 0) return false;
  return entry.stage !== "managementOutputReceived" && entry.stage !== "finalOutput";
}

export interface HistorySummary {
  input: number;
  output: number;
  total: number;
  apiCalls: number;
  elapsed?: string;
}

export function historySummary(history: HistoryEntry[]): HistorySummary {
  let input = 0;
  let output = 0;
  let apiCalls = 0;
  for (const entry of history) {
    if (!isCountableCall(entry)) continue;
    input += entry.inputTokens;
    output += entry.outputTokens;
    apiCalls += 1;
  }
  const elapsed = [...history].reverse().find((entry) => entry.stage === "finalOutput")?.elapsed;
  return { input, output, total: input + output, apiCalls, ...(elapsed ? { elapsed } : {}) };
}

export function apiCallLabel(count: number): string {
  return `${count} API call${count === 1 ? "" : "s"}`;
}

export function formatTokenCount(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return String(count);
}

export function swiftDate(seconds: number | undefined): Date | undefined {
  if (seconds === undefined) return undefined;
  const date = new Date((seconds + SWIFT_EPOCH_OFFSET) * 1000);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export function stepCountLabel(count: number): string {
  return `${count} recorded step${count === 1 ? "" : "s"}`;
}
