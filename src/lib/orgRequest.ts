import { classifyOrgError, defaultErrorMessage, readErrorCode, readErrorMessage, type OrgErrorKind } from "./teamAccess";

export interface OrgRequestInit {
  url: string;
  options: RequestInit;
}

export type OrgResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; kind: OrgErrorKind; message: string; code?: string };

export interface OrgRequestContext {
  context?: "invitations";
  fallback?: string;
}

/** Runs one org API call. 204 and empty bodies yield `data: undefined`; failures never throw. */
export async function requestOrg<T = undefined>(
  { url, options }: OrgRequestInit,
  { context, fallback }: OrgRequestContext = {},
): Promise<OrgResult<T>> {
  let response: Response;
  try {
    response = await fetch(url, options);
  } catch {
    return { ok: false, status: 0, kind: "network", message: defaultErrorMessage("network") };
  }

  let text = "";
  if (response.status !== 204) {
    try {
      text = await response.text();
    } catch {
      text = "";
    }
  }

  let body: unknown = undefined;
  let parsed = true;
  if (text.trim() !== "") {
    try {
      body = JSON.parse(text);
    } catch {
      parsed = false;
    }
  }

  if (response.ok) {
    if (!parsed) {
      return { ok: false, status: response.status, kind: "bad-response", message: defaultErrorMessage("bad-response") };
    }
    return { ok: true, status: response.status, data: body as T };
  }

  const kind = classifyOrgError(response.status, parsed ? body : undefined, context);
  const message = readErrorMessage(parsed ? body : undefined, fallback ?? defaultErrorMessage(kind));
  const code = parsed ? readErrorCode(body) : undefined;
  return code ? { ok: false, status: response.status, kind, message, code } : { ok: false, status: response.status, kind, message };
}
