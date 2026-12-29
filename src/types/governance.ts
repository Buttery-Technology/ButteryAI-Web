export interface AccessApprovalRequest {
  id: string;
  organizationID: string;
  requesterId: string;
  tool: string;
  action: string;
  target?: string;
  matchedRuleName?: string;
  reason?: string;
  requesterJustification?: string;
  status: string;
  approverId?: string;
  decisionReason?: string;
  createdAt?: string;
  decidedAt?: string;
  expiresAt?: string;
}

export interface AccessApprovalListResponse {
  items: AccessApprovalRequest[];
  total: number;
}

export type ErrorDetailKind = "provider" | "tool" | "engine";

export interface ErrorDetail {
  reference: string;
  kind: ErrorDetailKind;
  code: string;
  occurredAt: number | string;
  expiresAt: number | string;
  conversationId?: string;
  queryId: string;
  requester: { userId?: string; externalUserId?: string; isLocalUser: boolean };
  source: { provider?: string; model?: string; nodeName?: string; toolName?: string };
  maskedText: string;
  maskedTextTruncated: boolean;
}

export type FeedbackVerdict = "positive" | "negative" | "correction";
export type FeedbackReason = "wrong" | "didNotAnswer" | "incomplete" | "outdated" | "other";

export interface AnswerFeedbackBody {
  queryID: string;
  conversationID: string;
  source: "thumbs";
  verdict: FeedbackVerdict;
  reason?: FeedbackReason;
  text?: string;
  correctionText?: string;
}

export type FeedbackOutcomeKind =
  | "recorded"
  | "savedForYou"
  | "savedAndSentForReview"
  | "companyDisagrees"
  | "answerNotFound"
  | "learningOff"
  | "notAllowed"
  | "engineUnreachable"
  | "processing";

export interface AnswerFeedbackResponse {
  kind: FeedbackOutcomeKind | string;
  companyKnowledgeName?: string;
  reviewID?: string;
}
