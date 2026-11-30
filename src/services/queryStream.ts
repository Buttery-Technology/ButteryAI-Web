import { queryFailure, shownFailure } from "./queryFailure";

/** One turn's stream, folded chunk by chunk with `foldOutput` and `withRaw`. */
export interface Turn {
  /** A chunk carried a `failure`, so an error frame, a dropped connection or a close before `done` keeps the turn's text. */
  failed: boolean;
  /** What the latest failure shows, until a later completed chunk with text replaces it. */
  failure: string | null;
  /** The latest completed chunk's text, or a raw payload. */
  answer: string | null;
  /** The management engine's latest in-progress text, until another chunk ends it. */
  pending: string | null;
  /** The management engine's in-progress text that a completed chunk without text closed. */
  reply: string | null;
  /** The latest text of any status. */
  latest: string | null;
  /** From chunks without a failure: "unfinished" once one has a status other than completed or one DAIS doesn't treat as an end (in progress, queued, unknown), else "completed" once one is completed. */
  ended: "completed" | "unfinished" | null;
}

export const newTurn = (): Turn => ({ failed: false, failure: null, answer: null, pending: null, reply: null, latest: null, ended: null });

/** A QueryOutput's text: its first content item with text, a string or an object message's text and refusal parts. Reasoning items are never text. */
export function extractText(queryOutput: Record<string, unknown>): string | null {
  const content = queryOutput.content as Array<Record<string, unknown>> | undefined;
  if (!content) return null;

  for (const item of content) {
    if (item.type === "reasoning") continue;
    if (Array.isArray(item.content)) {
      const parts = item.content as Array<Record<string, unknown>>;
      const texts: string[] = [];
      for (const part of parts) {
        if (typeof part.text === "string" && part.text) {
          texts.push(part.text);
        } else if (typeof part.refusal === "string" && part.refusal) {
          texts.push(part.refusal);
        }
      }
      if (texts.length > 0) return texts.join("");
    }
    if (typeof item === "string" && item) {
      return item;
    }
  }
  return null;
}

/** Whether DAIS's management engine, or DAIS itself, wrote the chunk: both attribute it to the `local-management` node. */
const fromManagement = (queryOutput: Record<string, unknown>): boolean =>
  Array.isArray(queryOutput.nodes) && queryOutput.nodes.some((node) => (node as { id?: unknown } | null)?.id === "local-management");

/** Folds in one chunk, given its text and what its `failure` shows (null without one). Only a later completed chunk with text replaces a failure. */
function withOutput(turn: Turn, status: unknown, text: string | null, failure: string | null, management: boolean): Turn {
  if (failure !== null) return { ...turn, failed: true, failure };
  if (status === "completed" || status === undefined) {
    const next = { ...turn, ended: turn.ended ?? "completed" };
    return text ? { ...next, failure: null, answer: text, latest: text } : { ...next, reply: turn.pending };
  }
  return {
    ...turn,
    pending: status === "inProgress" && management ? (text ?? turn.pending) : null,
    latest: text ?? turn.latest,
    ended: status === "inProgress" || status === "queued" || status === "unknown" ? turn.ended : "unfinished",
  };
}

/** Folds in one decoded QueryOutput: its text and, when it carries a valid `failure`, what that failure shows. */
export function foldOutput(turn: Turn, queryOutput: Record<string, unknown>): Turn {
  const text = extractText(queryOutput);
  const typed = queryFailure(queryOutput);
  return withOutput(turn, queryOutput.status, text, typed === null ? null : shownFailure(text, typed), fromManagement(queryOutput));
}

/** Folds in a payload that isn't JSON. It never replaces a failure. */
export const withRaw = (turn: Turn, text: string): Turn => (text ? { ...turn, answer: text, latest: text } : turn);

/** What Dashboard Chat shows: the failure while it is the latest word, else the latest completed text. */
export const chatText = (turn: Turn): string | null => turn.failure ?? turn.answer;

/** What Dashboard Chat returns and saves when the stream ends: `chatText`, else the management engine's closed in-progress text, which is how it sends its reply; with neither, "" when the turn completed and null when it didn't. */
export const chatResult = (turn: Turn): string | null => chatText(turn) ?? turn.reply ?? (turn.ended === "completed" ? "" : null);

/** What node Overview shows: the failure while it is the latest word, else the latest text of any status. */
export const overviewText = (turn: Turn): string | null => turn.failure ?? turn.latest;
