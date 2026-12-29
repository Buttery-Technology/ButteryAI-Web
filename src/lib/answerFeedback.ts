const NOT_RECORDED = new Set(["answerNotFound", "engineUnreachable"]);

export function feedbackWasRecorded(kind: string): boolean {
  return !NOT_RECORDED.has(kind);
}

export function responseKind(data: unknown): string {
  const kind = data && typeof data === "object" ? (data as { kind?: unknown }).kind : undefined;
  return typeof kind === "string" && kind ? kind : "recorded";
}
