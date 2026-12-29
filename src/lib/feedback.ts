import type { AnswerFeedbackBody, FeedbackOutcomeKind, FeedbackReason } from "../types/governance";

const OUTCOME_COPY: Record<FeedbackOutcomeKind, string> = {
  recorded: "Thanks for the feedback.",
  savedForYou: "Saved. Your future answers will use your correction.",
  savedAndSentForReview: "Saved for you and sent to your company's approvers.",
  companyDisagrees: "Your company's knowledge says otherwise, so your correction wasn't applied. It was sent to your company's approvers.",
  answerNotFound: "This answer can no longer be rated.",
  learningOff: "Feedback noted. Learning from feedback is off for your plan.",
  notAllowed: "Your rating was recorded. Your role can't save corrections.",
  engineUnreachable: "Couldn't reach the engine that answered. Try again later.",
  processing: "Feedback sent. It will be applied shortly.",
};

export const FEEDBACK_REASONS: { id: FeedbackReason; label: string }[] = [
  { id: "wrong", label: "Wrong" },
  { id: "didNotAnswer", label: "Didn't answer" },
  { id: "incomplete", label: "Incomplete" },
  { id: "outdated", label: "Out of date" },
  { id: "other", label: "Other" },
];

export function feedbackOutcomeMessage(kind: string): string {
  return Object.prototype.hasOwnProperty.call(OUTCOME_COPY, kind) ? OUTCOME_COPY[kind as FeedbackOutcomeKind] : OUTCOME_COPY.recorded;
}

/** A failed POST maps the way the Mac does: 403/404 means the answer is gone, anything else is unreachable. */
export function feedbackFailureKind(status: number): FeedbackOutcomeKind {
  return status === 403 || status === 404 ? "answerNotFound" : "engineUnreachable";
}

export function feedbackBody(input: {
  queryID: string;
  conversationID: string;
  positive: boolean;
  reason?: FeedbackReason;
  comment?: string;
  correction?: string;
}): AnswerFeedbackBody {
  const base = { queryID: input.queryID, conversationID: input.conversationID, source: "thumbs" as const };
  if (input.positive) return { ...base, verdict: "positive" };
  const text = input.comment?.trim().slice(0, 2000) || undefined;
  const correctionText = input.correction?.trim().slice(0, 4000) || undefined;
  const body: AnswerFeedbackBody = { ...base, verdict: correctionText ? "correction" : "negative" };
  if (input.reason) body.reason = input.reason;
  if (text) body.text = text;
  if (correctionText) body.correctionText = correctionText;
  return body;
}
