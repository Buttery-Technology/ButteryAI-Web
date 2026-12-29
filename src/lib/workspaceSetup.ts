export const WORKSPACE_ACCESS = "open";
export const SESSION_EXPIRED_MESSAGE = "Your session expired. Please sign in again.";
export const EXISTING_WORKSPACE_MESSAGE = "You already have a Workspace on this account.";
export const CREATE_FAILED_MESSAGE = "Couldn't create your Workspace. Try again.";
export const JOIN_FAILED_MESSAGE = "Couldn't join the Workspace. Try again.";

export type SetupStep = "profile" | "cluster" | "create" | "join";

export interface RequestFailure {
  status: number;
  kind: string;
  message: string;
  code?: string;
}

export interface SetupFailure {
  message: string;
  signedOut?: true;
  existing?: true;
}

export function setupStepFromParam(param: string | null): SetupStep {
  return param === "cluster" || param === "create" || param === "join" ? param : "profile";
}

export function defaultWorkspaceName(fullName: string | null | undefined): string {
  const first = (fullName ?? "").trim().split(/\s+/)[0];
  return first ? `${first}'s Workspace` : "";
}

export function canCreateWorkspace(name: string, busy: boolean): boolean {
  return !busy && name.trim().length > 0;
}

export function createWorkspaceBody(name: string): { name: string; access: typeof WORKSPACE_ACCESS } {
  return { name: name.trim(), access: WORKSPACE_ACCESS };
}

export function readCreatedWorkspaceID(data: unknown): string | null {
  if (typeof data !== "object" || data === null) return null;
  const id = (data as { id?: unknown }).id;
  return typeof id === "string" && id.trim() !== "" ? id : null;
}

const rewriteClusterWord = (text: string) =>
  text.replace(/\bcluster(s?)\b/gi, (_match, plural: string) => "Workspace" + plural.toLowerCase());

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function workspaceText(text: string, userNames: readonly string[] = []): string {
  const names = userNames
    .filter((name) => name.trim() !== "" && !/^clusters?$/i.test(name.trim()))
    .sort((a, b) => b.length - a.length);
  if (names.length === 0) return rewriteClusterWord(text);
  return text
    .split(new RegExp(`(?<![\\p{L}\\p{N}_])(${names.map(escapeRegExp).join("|")})(?![\\p{L}\\p{N}_])`, "u"))
    .map((part, index) => (index % 2 === 1 ? part : rewriteClusterWord(part)))
    .join("");
}

export function localizeCards<T extends { header: string; title: string; description: string }>(cards: T[], userNames: readonly string[] = []): T[] {
  return cards.map((card) => ({
    ...card,
    header: workspaceText(card.header, userNames),
    title: workspaceText(card.title, userNames),
    description: workspaceText(card.description, userNames),
  }));
}

export function onboardingCardPath(card: { actionType: string; actionTarget: string }): string | null {
  if (card.actionType !== "sheet") return null;
  if (card.actionTarget === "createCluster") return "/setup?step=create";
  if (card.actionTarget === "joinCluster") return "/setup?step=join";
  return null;
}

export function createWorkspaceFailure(failure: RequestFailure): SetupFailure {
  if (failure.status === 401) return { message: SESSION_EXPIRED_MESSAGE, signedOut: true };
  if (failure.code === "USER_HAS_CLUSTER") return { message: EXISTING_WORKSPACE_MESSAGE, existing: true };
  if (failure.code === "TIER_LIMIT_EXCEEDED") return { message: workspaceText(failure.message) };
  switch (failure.kind) {
    case "network":
    case "rate-limited":
    case "forbidden":
    case "enterprise-required":
    case "conflict":
      return { message: workspaceText(failure.message) };
    default:
      return { message: CREATE_FAILED_MESSAGE };
  }
}

export function joinWorkspaceFailure(failure: RequestFailure): SetupFailure {
  if (failure.status === 401) return { message: SESSION_EXPIRED_MESSAGE, signedOut: true };
  if (failure.status === 404) return { message: "Invalid invite code." };
  if (failure.status === 409) return { message: "You are already a member of this Workspace." };
  if (failure.status === 410) {
    return { message: /^This invite /.test(failure.message) ? failure.message : "This invite is no longer valid." };
  }
  if (failure.kind === "network" || failure.kind === "rate-limited") return { message: failure.message };
  return { message: JOIN_FAILED_MESSAGE };
}
