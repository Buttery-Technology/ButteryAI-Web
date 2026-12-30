export type AuditKind = "toolCall" | "approval" | "policyEval" | "admin" | "dataAccess";
export type AuditStatus = "success" | "failure" | "denied" | "pending";

export const KIND_ORDER: AuditKind[] = ["toolCall", "approval", "policyEval", "admin", "dataAccess"];
export const KIND_CHIPS: AuditKind[] = ["toolCall", "approval", "dataAccess", "policyEval", "admin"];

const KIND_TITLES: Record<AuditKind, string> = {
  toolCall: "Tool calls",
  approval: "Approvals",
  dataAccess: "Data access",
  policyEval: "Policy checks",
  admin: "Admin",
};

export const kindTitle = (kind: AuditKind) => KIND_TITLES[kind];

export interface AuditRecord {
  id: string;
  occurredAt: string;
  tenantId: string;
  actor: { kind: string; userId?: string | null; credentialId?: string | null; systemReason?: string | null };
  kind: string;
  action: string;
  tool?: { name: string; risk?: string | null } | null;
  arguments?: { digest: string; redactedPreview?: string | null } | null;
  resource?: { type: string; id: string } | null;
  result: { status: string; code?: string | null; summary?: string | null };
  turnId?: string | null;
  traceId?: string | null;
  usageRefs?: string[];
  details?: Record<string, unknown>;
}

export interface AuditLink {
  sequence: number;
  previousHash: string;
  hash: string;
  record: AuditRecord;
}

export interface AuditLedgerPage {
  entries: AuditLink[];
  nextCursor?: string | null;
}

export interface AuditChainCheck {
  isValid: boolean;
  entriesVerified: number;
  brokenAtSequence?: number | null;
  anchorSequence?: number | null;
  tailSequence?: number | null;
  firstInvalidEntry?: unknown;
  expectedHash?: string | null;
  actualHash?: string | null;
  message?: string;
  verifiedAt: string | number;
  status?: string;
}

export interface ActivityFilter {
  kinds: AuditKind[];
  from?: string;
  to?: string;
}

export const PAGE_SIZE = 100;
export const INVERTED_RANGE_MESSAGE = "The end date must be after the start date.";

export const orderedKinds = (kinds: Iterable<AuditKind>) => {
  const chosen = new Set(kinds);
  return KIND_ORDER.filter((kind) => chosen.has(kind));
};

export const toggleKind = (kinds: AuditKind[], kind: AuditKind) =>
  orderedKinds(kinds.includes(kind) ? kinds.filter((k) => k !== kind) : [...kinds, kind]);

export function ledgerQuery(filter: ActivityFilter, options: { organizationId?: string; cursor?: string | null; limit: number }) {
  const kinds = orderedKinds(filter.kinds);
  return {
    kind: kinds.length ? kinds.join(",") : undefined,
    from: filter.from,
    to: filter.to,
    cursor: options.cursor ?? undefined,
    limit: options.limit,
    order: "newestFirst",
    organizationId: options.organizationId?.toLowerCase(),
  };
}

const pad = (n: number, width = 2) => String(Math.abs(n)).padStart(width, "0");

export const localDay = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export function defaultRange(now = new Date()) {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  return { from: localDay(from), through: localDay(now) };
}

const parseDay = (day: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
};

export function dayBounds(from: string, through: string): { from: string; to: string } | null {
  const start = parseDay(from);
  const last = parseDay(through);
  if (!start || !last) return null;
  const end = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
  return { from: start.toISOString(), to: end.toISOString() };
}

export const rangeIsInverted = (filter: ActivityFilter) =>
  !!filter.from && !!filter.to && Date.parse(filter.to) <= Date.parse(filter.from);

const SWIFT_REFERENCE_EPOCH = 978307200;

export function parseInstant(value: string | number | null | undefined): Date | null {
  if (value === null || value === undefined) return null;
  const ms = typeof value === "number" ? (value + SWIFT_REFERENCE_EPOCH) * 1000 : Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms) : null;
}

export function formatTimestamp(value: Date | string | number | null | undefined): string {
  const date = value instanceof Date ? value : parseInstant(value);
  if (!date) return "";
  const offset = -date.getTimezoneOffset();
  const zone = offset === 0 ? "Z" : `${offset > 0 ? "+" : "-"}${pad(Math.trunc(offset / 60))}:${pad(offset % 60)}`;
  return `${localDay(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}${zone}`;
}

export const countLabel = (n: number) => `${n} ${n === 1 ? "record" : "records"}`;

export type BannerTone = "neutral" | "verified" | "broken";

export function chainBanner(check: AuditChainCheck | null, state: { verifying: boolean; failure?: string | null }): { text: string; tone: BannerTone } {
  if (!check) {
    return { text: state.verifying ? "Checking the chain…" : (state.failure ?? "The chain hasn't been checked yet."), tone: "neutral" };
  }
  if (!check.isValid) {
    const at = check.brokenAtSequence;
    return { text: at === null || at === undefined ? "Chain broken" : `Chain broken at sequence ${at}`, tone: "broken" };
  }
  const verified = countLabel(check.entriesVerified);
  const time = formatTimestamp(check.verifiedAt);
  const anchor = check.anchorSequence;
  const tail = check.tailSequence;
  if (anchor === null || anchor === undefined || tail === null || tail === undefined) {
    return { text: `Verified ${verified} at ${time}`, tone: "verified" };
  }
  return { text: `Verified ${verified}, sequence ${anchor}…${tail}, at ${time}`, tone: "verified" };
}

export function actorLabel(actor: AuditRecord["actor"]) {
  if (actor.userId) return `${actor.kind} ${actor.userId.slice(0, 8)}`;
  if (actor.systemReason) return `${actor.kind}: ${actor.systemReason}`;
  return actor.kind;
}

export function outcomeParts(result: AuditRecord["result"]) {
  const { status, code } = result;
  if (!code || code.toLowerCase() === status.toLowerCase()) return [status];
  return [status, code];
}

export const outcomeLabel = (result: AuditRecord["result"]) => outcomeParts(result).join(" · ");

export function rowTime(occurredAt: string) {
  const date = parseInstant(occurredAt);
  if (!date) return occurredAt;
  return date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit" });
}

export function detailValue(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (Array.isArray(value)) return value.map((item) => detailValue(item) ?? "").join(",");
  if (typeof value !== "object") return String(value);
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length !== 1) return JSON.stringify(value);
  const inner = entries[0][1];
  if (inner && typeof inner === "object" && !Array.isArray(inner) && "_0" in (inner as Record<string, unknown>)) {
    return detailValue((inner as Record<string, unknown>)._0);
  }
  return detailValue(inner);
}

export interface DetailSection {
  title: string;
  fields: { label: string; value: string }[];
}

export function detailSections(link: AuditLink): DetailSection[] {
  const r = link.record;
  const section = (title: string, pairs: [string, string | null | undefined][]): DetailSection => ({
    title,
    fields: pairs.filter((pair): pair is [string, string] => !!pair[1]).map(([label, value]) => ({ label, value })),
  });
  const details = r.details ?? {};
  const sections: DetailSection[] = [
    section("Record", [
      ["Occurred", formatTimestamp(r.occurredAt) || r.occurredAt],
      ["Kind", r.kind],
      ["Action", r.action],
      ["Record ID", r.id?.toLowerCase()],
      ["Tenant", r.tenantId],
    ]),
    section("Actor", [
      ["Kind", r.actor.kind],
      ["User", r.actor.userId],
      ["Credential", r.actor.credentialId],
      ["Reason", r.actor.systemReason],
    ]),
  ];
  if (r.tool || r.arguments) {
    sections.push(section("Tool", [["Name", r.tool?.name], ["Risk", r.tool?.risk], ["Arguments digest", r.arguments?.digest]]));
  }
  if (r.resource) sections.push(section("Resource", [["Type", r.resource.type], ["ID", r.resource.id]]));
  sections.push(
    section("Result", [["Status", r.result.status], ["Code", r.result.code], ["Summary", r.result.summary]]),
    section("Context", [
      ["Turn", r.turnId],
      ["Trace", r.traceId?.toLowerCase()],
      ["Usage", r.usageRefs?.length ? r.usageRefs.join(", ") : null],
    ]),
  );
  const keys = Object.keys(details).sort();
  if (keys.length) sections.push(section("Details", keys.map((key) => [key, detailValue(details[key])])));
  sections.push(section("Chain", [["Hash", link.hash], ["Previous hash", link.previousHash]]));
  return sections.filter((s) => s.fields.length > 0);
}

export function mergeLinks(existing: AuditLink[], incoming: AuditLink[]) {
  const seen = new Set(existing.map((link) => link.sequence));
  return [...existing, ...incoming.filter((link) => !seen.has(link.sequence) && seen.add(link.sequence))];
}

export type ExportFormat = "csv" | "json";

export const CSV_COLUMNS = [
  "sequence",
  "occurredAt",
  "kind",
  "action",
  "actorKind",
  "actorUserId",
  "tool",
  "risk",
  "status",
  "code",
  "argumentsDigest",
  "resourceType",
  "resourceId",
  "turnId",
  "approvalId",
  "hash",
];

const FORMULA_LEADS = new Set(["=", "+", "-", "@", "\t", "\r"]);
const QUOTED = /[,;"\n\r]/;

export function csvCell(value: string) {
  const guarded = value.length && FORMULA_LEADS.has(value[0]) ? `'${value}` : value;
  return QUOTED.test(guarded) ? `"${guarded.replace(/"/g, '""')}"` : guarded;
}

const csvRow = (cells: string[]) => cells.map(csvCell).join(",") + "\r\n";

export function csvValues(link: AuditLink): string[] {
  const r = link.record;
  const approvalID = detailValue(r.details?.approvalId) ?? (r.resource?.type === "approval" ? r.resource.id : "");
  return [
    String(link.sequence),
    r.occurredAt,
    r.kind,
    r.action,
    r.actor.kind,
    r.actor.userId ?? "",
    r.tool?.name ?? "",
    r.tool?.risk ?? "",
    r.result.status,
    r.result.code ?? "",
    r.arguments?.digest ?? "",
    r.resource?.type ?? "",
    r.resource?.id ?? "",
    r.turnId ?? "",
    approvalID,
    link.hash,
  ];
}

export const encodeCSV = (links: AuditLink[]) => csvRow(CSV_COLUMNS) + links.map((link) => csvRow(csvValues(link))).join("");

export const exportFileName = (format: ExportFormat, now = new Date()) => `audit-ledger-${now.toISOString().slice(0, 10)}.${format}`;

export function exportDocument(options: {
  exportedAt: Date;
  organizationId?: string | null;
  filter: ActivityFilter;
  verification: AuditChainCheck | null;
  records: AuditLink[];
}) {
  return {
    exportedAt: options.exportedAt.toISOString(),
    organizationId: options.organizationId?.toLowerCase() ?? null,
    filters: { kinds: orderedKinds(options.filter.kinds), from: options.filter.from ?? null, to: options.filter.to ?? null },
    verification: options.verification,
    records: options.records,
  };
}

export const RECORD_CAP = 50_000;
export const EXPORT_PAGE_LIMIT = 1000;
export const MAX_RATE_LIMIT_WAITS = 5;
const DEFAULT_RETRY_AFTER = 5;
const MAX_RETRY_AFTER = 60;

export const retryDelay = (retryAfter?: number | null) =>
  Math.min(Math.max(retryAfter ?? DEFAULT_RETRY_AFTER, 1), MAX_RETRY_AFTER);

export function parseRetryAfter(header: string | null | undefined): number | null {
  if (!header) return null;
  const n = Number.parseInt(header.trim(), 10);
  return Number.isFinite(n) ? n : null;
}

export type PageFetch =
  | { ok: true; page: AuditLedgerPage }
  | { ok: false; status: number; retryAfter?: number | null; message?: string };

export class ActivityRequestError extends Error {
  constructor(
    readonly status: number,
    readonly retryAfter: number | null,
    message: string,
  ) {
    super(message);
  }
}

export class ExportCancelled extends Error {
  constructor() {
    super("Export cancelled.");
  }
}

export async function walkLedger(options: {
  fetchPage: (cursor: string | null) => Promise<PageFetch>;
  wait: (seconds: number) => Promise<void>;
  progress?: (count: number) => void;
  signal?: AbortSignal;
  cap?: number;
}): Promise<{ links: AuditLink[]; truncated: boolean }> {
  const cap = options.cap ?? RECORD_CAP;
  const links: AuditLink[] = [];
  const seen = new Set<number>();
  let cursor: string | null = null;
  let waits = 0;
  const ascending = (list: AuditLink[]) => [...list].sort((a, b) => a.sequence - b.sequence);
  for (;;) {
    if (options.signal?.aborted) throw new ExportCancelled();
    const result = await options.fetchPage(cursor);
    if (options.signal?.aborted) throw new ExportCancelled();
    if (!result.ok) {
      if (result.status === 429 && waits < MAX_RATE_LIMIT_WAITS) {
        waits += 1;
        await options.wait(retryDelay(result.retryAfter));
        continue;
      }
      throw new ActivityRequestError(result.status, result.retryAfter ?? null, result.message ?? "");
    }
    waits = 0;
    const { page } = result;
    const fresh = (page.entries ?? []).filter((link) => !seen.has(link.sequence) && seen.add(link.sequence));
    links.push(...fresh);
    options.progress?.(Math.min(links.length, cap));
    if (links.length >= cap) {
      return { links: ascending(links.slice(0, cap)), truncated: links.length > cap || !!page.nextCursor };
    }
    if (!page.nextCursor || fresh.length === 0) {
      return { links: ascending(links), truncated: !!page.nextCursor };
    }
    cursor = page.nextCursor;
  }
}

export type ActivityWork = "load activity" | "check the chain" | "export activity";

export const OWNERS_AND_ADMINS_ONLY = "Only owners and admins can see this organization's activity.";

export function activityError(status: number, work: ActivityWork, options: { retryAfter?: number | null; detail?: string } = {}) {
  if (status === 403) return OWNERS_AND_ADMINS_ONLY;
  if (status === 429) return `Too many requests. Try again in ${retryDelay(options.retryAfter)} seconds.`;
  if (status === 0) return `Couldn't ${work}: ${(options.detail || "the server didn't respond").replace(/\.+$/, "")}.`;
  return `Couldn't ${work} (HTTP ${status}).`;
}

export type ExportState =
  | { kind: "idle" }
  | { kind: "running"; format: ExportFormat; count: number }
  | { kind: "finished"; count: number; truncated: boolean; fileName: string }
  | { kind: "cancelled" }
  | { kind: "failed"; message: string };

const FORMAT_TITLES: Record<ExportFormat, string> = { csv: "CSV", json: "JSON" };

export function exportMessage(state: ExportState): string | null {
  switch (state.kind) {
    case "running":
      return `Exporting ${FORMAT_TITLES[state.format]}… ${countLabel(state.count)} so far`;
    case "finished":
      return state.truncated
        ? `Exported the newest ${countLabel(state.count)} to ${state.fileName}. Narrow the dates to export older ones.`
        : `Exported ${countLabel(state.count)} to ${state.fileName}.`;
    case "cancelled":
      return "Export cancelled.";
    case "failed":
      return state.message;
    default:
      return null;
  }
}

export const canSeeActivity = (user: { primaryOrganizationID?: string; orgRole?: string } | null | undefined) =>
  !!user?.primaryOrganizationID && (user.orgRole === "owner" || user.orgRole === "admin");

export type ActivityResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; retryAfter: number | null; detail?: string };

export async function fetchActivity<T>(request: { url: string; options: RequestInit }, signal?: AbortSignal): Promise<ActivityResult<T>> {
  let response: Response;
  try {
    response = await fetch(request.url, signal ? { ...request.options, signal } : request.options);
  } catch (error) {
    return { ok: false, status: 0, retryAfter: null, detail: error instanceof Error ? error.message : String(error) };
  }
  if (!response.ok) {
    return { ok: false, status: response.status, retryAfter: parseRetryAfter(response.headers.get("Retry-After")) };
  }
  try {
    return { ok: true, data: (await response.json()) as T };
  } catch (error) {
    return { ok: false, status: 0, retryAfter: null, detail: error instanceof Error ? error.message : "the reply wasn't valid JSON" };
  }
}

export const pause = (seconds: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal?.aborted) return resolve();
    const timer = setTimeout(done, seconds * 1000);
    function done() {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    }
    signal?.addEventListener("abort", done);
  });
