const REFERENCE = /^E-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isAbsentOr = (value: unknown, test: (value: unknown) => boolean): boolean =>
  value === undefined || value === null || test(value);

const isString = (value: unknown): boolean => typeof value === "string";
const isUUID = (value: unknown): boolean => typeof value === "string" && UUID.test(value);

export interface QueryFailure {
  notice: string;
  reference: string | null;
}

/** A chunk's `failure`: its plain notice (message, plus ` Reference: <reference>` when canonical) and that reference; null when absent or not a valid `QueryFailure`. */
export function queryFailure(queryOutput: unknown): QueryFailure | null {
  if (!isObject(queryOutput) || !isObject(queryOutput.failure)) return null;
  const { code, message, retryable, reference, clusterID, organizationID } = queryOutput.failure;
  if (typeof code !== "string" || typeof message !== "string" || !message || typeof retryable !== "boolean") return null;
  if (!isAbsentOr(reference, isString) || !isAbsentOr(clusterID, isUUID) || !isAbsentOr(organizationID, isUUID)) return null;
  const canonical = typeof reference === "string" && REFERENCE.test(reference) ? reference : null;
  return { notice: canonical === null ? message : `${message} Reference: ${canonical}`, reference: canonical };
}

/** What a chunk with a failure shows: its content when that contains the notice (a partial answer before it, or a management Status block after it) or the failure's own ` Reference: <reference>` (guidance DAIS wrote around it), else the notice. */
export const shownFailure = (content: string | null, failure: QueryFailure): string =>
  content !== null &&
  (content.includes(failure.notice) || (failure.reference !== null && content.includes(` Reference: ${failure.reference}`)))
    ? content
    : failure.notice;
