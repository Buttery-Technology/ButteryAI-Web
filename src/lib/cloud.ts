import type { OrgResult } from "./orgRequest";

export interface CloudModel {
  model: string;
  provider: string;
}

export interface CloudNode {
  id: string;
  name: string;
  model: string;
  provider: string;
  instructions?: string;
  knowledgeIDs?: string[];
  topics?: string[];
  keywords?: string[];
}

export interface CloudWorkflow {
  id: string;
  name: string;
  nodeIDs: string[];
}

export interface CloudLink {
  from: string;
  to: string;
  trigger?: "manual" | "onSuccess" | "contains" | null;
  phrase?: string | null;
  purpose?: string | null;
}

export interface CloudDeployment {
  id: string;
  clusterID: string;
  name: string;
  kind: "node" | "cluster";
  nodes: CloudNode[];
  links?: CloudLink[];
  chainedLinks?: boolean | null;
  workflows?: CloudWorkflow[];
  status: string;
  hasProductKey: boolean;
}

export interface CloudListing {
  models: CloudModel[];
  deployments: CloudDeployment[];
  syncedModels?: unknown[];
}

export interface CloudManifestNode {
  id: string;
  name: string;
  model: string;
  provider: string;
  instructions?: string;
  topics?: string[];
  keywords?: string[];
}

export interface CloudManifest {
  name: string;
  kind: "node";
  nodes: [CloudManifestNode];
}

export interface CloudStep {
  nodeID: string;
  model: string;
  provider: string;
  inputTokens: number;
  outputTokens: number;
  estimated: boolean;
}

export interface CloudReply {
  text: string;
  model: string;
  provider: string;
  queryID: string;
  inputTokens: number;
  outputTokens: number;
  steps: CloudStep[];
}

export interface CloudQuery {
  query: string;
  nodeID?: string;
  workflowID?: string;
  consultNodeID?: string;
}

export type CloudFailure = number | "network" | "bad-response" | "not-available";

export function cloudErrorMessage(failure: CloudFailure): string {
  switch (failure) {
    case "not-available":
      return "Buttery Cloud is unavailable on this server.";
    case "network":
      return "Couldn’t reach Buttery Cloud. Refresh to check the deployment before retrying.";
    case "bad-response":
      return "Buttery Cloud returned an unexpected response. Refresh to check the deployment.";
    case 400:
      return "Check your node, workflow and query settings.";
    case 401:
      return "Sign in again to use Buttery Cloud.";
    case 402:
      return "You’re out of credits for now.";
    case 403:
      return "Check your plan and permissions for this action.";
    case 404:
      return "This cluster or deployment is unavailable to your account.";
    case 409:
      return "Check for a duplicate name or a change to the cluster. Refresh and review the deployment.";
    case 413:
      return "The deployment or query is too large.";
    case 429:
      return "Too many requests right now. Try again in a moment.";
    case 502:
      return "The model provider could not complete the query.";
    case 503:
      return "Check that the deployment’s models, nodes and shared knowledge are still available.";
    default:
      return "Buttery Cloud could not complete this request.";
  }
}

export function listingFailure(result: OrgResult<CloudListing> | null): CloudFailure | null {
  if (!result) return null;
  if (!result.ok) return result.kind === "network" ? "network" : result.status;
  return result.data ? null : "bad-response";
}

export const sameID = (a: string | undefined | null, b: string | undefined | null): boolean =>
  !!a && !!b && a.toLowerCase() === b.toLowerCase();

export const statusLabel = (status: string): string => (status ? status.charAt(0).toUpperCase() + status.slice(1) : "Unknown");

export const nodeCountLabel = (deployment: Pick<CloudDeployment, "kind" | "nodes">): string =>
  deployment.kind === "node" ? "Single node" : `${deployment.nodes.length} ${deployment.nodes.length === 1 ? "node" : "nodes"}`;

export function providerLabel(provider: string): string {
  switch (provider) {
    case "deepinfra":
      return "DeepInfra";
    case "verda":
      return "Verda";
    case "vertex":
      return "Google Cloud";
    default:
      return provider;
  }
}

export const modelKey = (model: CloudModel): string => `${model.provider}\u0000${model.model}`;

type Entitlements = readonly { key: string }[] | undefined;

const hasPermission = (permissions: readonly string[] | undefined, key: string) => permissions === undefined || permissions.includes(key);

/** Unknown entitlements (the subscription read failed) defer to the server, which enforces the plan. */
const entitled = (entitlements: Entitlements, key: string) => entitlements === undefined || entitlements.some((e) => e.key === key);

/** The Settings entry shows only when the owner can reach the routes and there is something to do. */
export const showCloudEntry = (listing: CloudListing | null): boolean =>
  !!listing && (listing.models.length > 0 || listing.deployments.length > 0);

export const canDeploy = (listing: CloudListing, entitlements: Entitlements, permissions: readonly string[] | undefined): boolean =>
  listing.models.length > 0 && entitled(entitlements, "deployment.cloud") && hasPermission(permissions, "node.create");

export function canChat(deployment: CloudDeployment, target: CloudTarget | null, permissions: readonly string[] | undefined): boolean {
  if (deployment.status !== "ready" || !hasPermission(permissions, "chat") || !hasPermission(permissions, "node.interact")) return false;
  if (target?.kind === "workflow" && !hasPermission(permissions, "workflow.view")) return false;
  if (deployment.nodes.some((node) => (node.knowledgeIDs ?? []).length > 0) && !hasPermission(permissions, "knowledge.view")) return false;
  return true;
}

/** Nodes the Server accepts as consultNodeID for a query sent to `nodeID`: its manual links only. */
export function consultTargets(deployment: CloudDeployment, nodeID: string): CloudNode[] {
  const targets = (deployment.links ?? []).filter((link) => sameID(link.from, nodeID) && (link.trigger ?? "manual") === "manual").map((link) => link.to);
  return deployment.nodes.filter((node) => targets.some((id) => sameID(id, node.id)));
}

export type CloudTarget = { kind: "node"; id: string } | { kind: "workflow"; id: string };

export function queryBody(query: string, target: CloudTarget, consultNodeID: string | null): CloudQuery {
  if (target.kind === "workflow") return { query, workflowID: target.id };
  return consultNodeID ? { query, nodeID: target.id, consultNodeID } : { query, nodeID: target.id };
}

export const nodeName = (deployment: CloudDeployment, nodeID: string): string =>
  deployment.nodes.find((node) => sameID(node.id, nodeID))?.name ?? "Unknown node";

const automatic = (link: CloudLink) => link.trigger === "onSuccess" || link.trigger === "contains";

/** A one-hop deployment saved before chained links must be republished before its links make more billed calls. */
export function needsChainUpgrade(deployment: CloudDeployment): boolean {
  if (deployment.chainedLinks === true) return false;
  const links = deployment.links ?? [];
  const sources = links.filter(automatic).map((link) => link.from);
  return links.some((link) => sources.some((id) => sameID(id, link.to)));
}

/** The links a query to `source` follows, as the Server runs them: at most 8 nodes, no revisits. */
export function chainPath(deployment: CloudDeployment, source: string, consult: string | null): CloudLink[] {
  const links = deployment.links ?? [];
  const chain: CloudLink[] = [];
  const visited = [source.toLowerCase()];
  let step = links.find((link) => sameID(link.from, source) && (consult ? sameID(link.to, consult) && !automatic(link) : automatic(link)));
  while (step && visited.length < 8 && !visited.includes(step.to.toLowerCase())) {
    visited.push(step.to.toLowerCase());
    chain.push(step);
    if (deployment.chainedLinks !== true) break;
    const from = step.to;
    step = links.find((link) => sameID(link.from, from) && automatic(link));
  }
  return chain;
}

export type KeyAccess = "allowed" | "plan" | "permission";

export function keyAccess(entitlements: Entitlements, permissions: readonly string[] | undefined): KeyAccess {
  if (!entitled(entitlements, "api_keys") || !entitled(entitlements, "deployment.cloud")) return "plan";
  if (!["node.create", "chat", "node.interact"].every((key) => hasPermission(permissions, key))) return "permission";
  return "allowed";
}

const byteLength = (value: string) => new TextEncoder().encode(value).length;
const blank = (value: string) => value.trim() === "";

export const MAX_QUERY_BYTES = 32768;

export const queryTooLong = (query: string): boolean => byteLength(query) > MAX_QUERY_BYTES;

export function splitTerms(value: string): string[] {
  const seen = new Set<string>();
  const terms: string[] = [];
  for (const raw of value.split(/[,\n]/)) {
    const term = raw.trim();
    if (!term || seen.has(term.toLowerCase())) continue;
    seen.add(term.toLowerCase());
    terms.push(term);
  }
  return terms;
}

export interface NodeDraft {
  name: string;
  model: CloudModel | null;
  topics: string;
  keywords: string;
  instructions: string;
}

export const emptyDraft = (): NodeDraft => ({ name: "", model: null, topics: "", keywords: "", instructions: "" });

export type DraftResult = { ok: true; manifest: CloudManifest } | { ok: false; message: string };

/** Mirrors the Mac's new-node publish and the Server's manifest limits, so a bad draft never leaves the page. */
export function buildNodeManifest(
  draft: NodeDraft,
  available: readonly CloudModel[],
  existingNames: readonly string[],
  newID: () => string,
): DraftResult {
  const name = draft.name.trim();
  if (!name || byteLength(name) > 160 || name.includes("\0")) return { ok: false, message: "Enter a shorter, nonempty deployment name." };
  const model = draft.model;
  if (!model || !available.some((m) => m.model === model.model && m.provider === model.provider)) {
    return { ok: false, message: "Choose an available model." };
  }
  if (existingNames.some((existing) => existing.toLowerCase() === name.toLowerCase())) {
    return { ok: false, message: "Choose a different name. This deployment name is already in use." };
  }
  const node: CloudManifestNode = { id: newID(), name, model: model.model, provider: model.provider };
  const instructions = draft.instructions.trim();
  if (instructions) {
    if (byteLength(instructions) > 8192) return { ok: false, message: `Instructions for ${name} exceed 8,192 bytes.` };
    if (instructions.includes("\0")) return { ok: false, message: `Remove null characters from instructions for ${name}.` };
    node.instructions = instructions;
  }
  for (const label of ["topics", "keywords"] as const) {
    const values = splitTerms(draft[label]);
    if (values.length === 0) continue;
    if (values.length > 32) return { ok: false, message: `Enter up to 32 ${label} for ${name}.` };
    if (values.some((v) => blank(v) || byteLength(v) > 128 || v.includes("\0"))) {
      return { ok: false, message: `Use nonempty ${label} of up to 128 bytes each for ${name}.` };
    }
    node[label] = values;
  }
  return { ok: true, manifest: { name, kind: "node", nodes: [node] } };
}

export interface StepProgress {
  nodeID: string;
  output?: string;
  step?: CloudStep;
}

export interface CloudProgress {
  running: string | null;
  steps: StepProgress[];
  reply: CloudReply | null;
  failed: number | null;
}

export const newProgress = (): CloudProgress => ({ running: null, steps: [], reply: null, failed: null });

export type CloudEvent =
  | { event: "started"; nodeID: string }
  | { event: "completed"; nodeID: string; output?: string; step?: CloudStep }
  | { event: "done"; reply: CloudReply }
  | { event: "failed"; status?: number };

export function foldCloudEvent(progress: CloudProgress, event: CloudEvent): CloudProgress {
  switch (event.event) {
    case "started":
      return { ...progress, running: event.nodeID };
    case "completed":
      return { ...progress, running: null, steps: [...progress.steps, { nodeID: event.nodeID, output: event.output, step: event.step }] };
    case "done":
      return { ...progress, running: null, reply: event.reply };
    case "failed":
      return { ...progress, running: null, failed: typeof event.status === "number" ? event.status : 500 };
    default:
      return progress;
  }
}

const isReply = (value: unknown): value is CloudReply =>
  !!value && typeof value === "object" && typeof (value as CloudReply).text === "string" && Array.isArray((value as CloudReply).steps);

function parseEvent(line: string): CloudEvent | null {
  let value: unknown;
  try {
    value = JSON.parse(line);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const event = value as Record<string, unknown>;
  switch (event.event) {
    case "started":
      return typeof event.nodeID === "string" ? { event: "started", nodeID: event.nodeID } : null;
    case "completed":
      return typeof event.nodeID === "string"
        ? { event: "completed", nodeID: event.nodeID, output: typeof event.output === "string" ? event.output : undefined, step: event.step as CloudStep | undefined }
        : null;
    case "done":
      return isReply(event.reply) ? { event: "done", reply: event.reply } : null;
    case "failed":
      return { event: "failed", status: typeof event.status === "number" ? event.status : undefined };
    default:
      return null;
  }
}

const MAX_LINE = 512 * 1024;

export type CloudQueryResult = { ok: true; reply: CloudReply } | { ok: false; message: string; partial: boolean };

/** Runs one query once. A billed query is never retried here, even after a dropped stream. */
export async function runCloudQuery(
  request: { url: string; options: RequestInit },
  onProgress: (progress: CloudProgress) => void,
): Promise<CloudQueryResult> {
  let response: Response;
  try {
    response = await fetch(request.url, request.options);
  } catch {
    return { ok: false, message: cloudErrorMessage("network"), partial: false };
  }
  if (!response.ok) {
    return { ok: false, message: cloudErrorMessage(response.status), partial: false };
  }
  const type = response.headers.get("Content-Type") ?? "";
  if (!type.includes("application/x-ndjson")) {
    try {
      const body: unknown = await response.json();
      if (isReply(body)) {
        onProgress(foldCloudEvent(newProgress(), { event: "done", reply: body }));
        return { ok: true, reply: body };
      }
    } catch {
      // fall through
    }
    return { ok: false, message: cloudErrorMessage("bad-response"), partial: false };
  }
  if (!response.body) return { ok: false, message: cloudErrorMessage("bad-response"), partial: false };

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let progress = newProgress();
  const apply = (line: string): boolean => {
    if (!line.trim()) return true;
    const event = parseEvent(line);
    if (!event) return false;
    progress = foldCloudEvent(progress, event);
    onProgress(progress);
    return true;
  };
  const stop = (message: string): CloudQueryResult => {
    void reader.cancel().catch(() => undefined);
    return { ok: false, message, partial: progress.steps.length > 0 };
  };

  try {
    for (;;) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      let newline = buffer.indexOf("\n");
      while (newline >= 0) {
        if (!apply(buffer.slice(0, newline))) return stop(cloudErrorMessage("bad-response"));
        buffer = buffer.slice(newline + 1);
        newline = buffer.indexOf("\n");
      }
      if (buffer.length > MAX_LINE) return stop(cloudErrorMessage("bad-response"));
      if (done) break;
      if (progress.reply || progress.failed !== null) {
        void reader.cancel().catch(() => undefined);
        break;
      }
    }
    if (!progress.reply && progress.failed === null && buffer.trim() && !apply(buffer)) return stop(cloudErrorMessage("bad-response"));
  } catch {
    return stop(cloudErrorMessage("network"));
  }

  if (progress.reply) return { ok: true, reply: progress.reply };
  if (progress.failed !== null) return { ok: false, message: cloudErrorMessage(progress.failed), partial: progress.steps.length > 0 };
  return { ok: false, message: cloudErrorMessage("network"), partial: progress.steps.length > 0 };
}

/** The Mac's API Access sample: headers, then the request body for the selected target with sorted keys. */
export function apiSample(body: CloudQuery): string {
  const sorted: Record<string, string> = {};
  for (const key of Object.keys(body).sort() as (keyof CloudQuery)[]) {
    const value = body[key];
    if (value !== undefined) sorted[key] = value;
  }
  return `Authorization: Bearer <deployment key>\nContent-Type: application/json\n\n${JSON.stringify(sorted, null, 2)}`;
}

export function runUsage(steps: readonly CloudStep[], creditsEnforced: boolean): string {
  if (creditsEnforced) return "Billed in credits";
  const total = steps.reduce((sum, step) => sum + step.inputTokens + step.outputTokens, 0);
  return (steps.some((step) => step.estimated) ? "≈ " : "") + `${total.toLocaleString("en-US")} tokens`;
}

export const stepTokens = (step: CloudStep): string =>
  `${step.inputTokens.toLocaleString("en-US")} input · ${step.outputTokens.toLocaleString("en-US")} output tokens${step.estimated ? " (estimated)" : ""}`;

export const stepCountLabel = (count: number): string => `${count} ${count === 1 ? "step" : "steps"}`;
