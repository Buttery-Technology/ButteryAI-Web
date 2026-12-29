import type { ErrorDetail } from "../types/governance";

export type LookupOutcome =
  | { kind: "found"; detail: ErrorDetail }
  | { kind: "forbidden" }
  | { kind: "notFound" }
  | { kind: "unavailable" };

export interface LookupAttempt {
  status: number;
  body: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function interpretAttempt(attempt: LookupAttempt, reference: string): LookupOutcome {
  const body = isRecord(attempt.body) ? attempt.body : undefined;
  if (attempt.status === 200) {
    const detail = body?.detail;
    if (body?.status === "found" && isRecord(detail) && detail.reference === reference) {
      return { kind: "found", detail: detail as unknown as ErrorDetail };
    }
    return { kind: "unavailable" };
  }
  if (attempt.status === 403) return { kind: "forbidden" };
  if (attempt.status === 404 && body?.status === "not_found") return { kind: "notFound" };
  return { kind: "unavailable" };
}

const RANK: Record<LookupOutcome["kind"], number> = { found: 3, unavailable: 2, forbidden: 1, notFound: 0 };

export function betterOutcome(current: LookupOutcome, next: LookupOutcome): LookupOutcome {
  return RANK[next.kind] > RANK[current.kind] ? next : current;
}

export function formatErrorWhen(value: number | string | undefined): string {
  if (value === undefined || value === "") return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function formatErrorDay(value: number | string | undefined): string {
  if (value === undefined || value === "") return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { dateStyle: "medium" });
}

export function runByLabel(requester: ErrorDetail["requester"]): string {
  if (requester.isLocalUser) return "This Mac's user";
  return requester.userId || requester.externalUserId || "Unknown";
}

export function errorSourceLabel(source: ErrorDetail["source"]): string {
  return [source.toolName, source.nodeName, source.provider, source.model]
    .map((part) => part?.trim())
    .filter((part): part is string => !!part)
    .join(" · ");
}

export const LOOKUP_NOTE = "Keys and passwords were masked before this was stored.";
export const LOOKUP_NOTE_TRUNCATED = " It was cut to fit.";
