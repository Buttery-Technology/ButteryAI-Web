export type KnowledgeAccess = "public" | "internal" | "restricted" | "confidential";
export type KnowledgeScope = "device" | "cluster" | "shared";
export type KnowledgeReviewState = "none" | "pendingCompany" | "approved" | "rejected" | "suppressed";

export interface KnowledgeItem {
  id: string;
  name: string;
  description: string;
  categories: string[];
  topics: string[];
  subTopics: string[];
  tags: string[];
  domain?: string;
  underlyingDataType: string;
  access: KnowledgeAccess;
  createdAt?: string;
  updatedAt?: string;
  hasUnderlyingData: boolean;
  scope: KnowledgeScope;
  sourceFilename?: string;
  mimeType?: string;
  fileSize?: number;
  accessCount: number;
  chunkCount?: number;
  linkedNodeIDs: string[];
  extractedText?: string;
  organizationID?: string;
  reviewState?: KnowledgeReviewState;
  isCompanyKnowledge?: boolean;
}

export interface KnowledgeListResponse {
  items: KnowledgeItem[];
  total: number;
}

export interface KnowledgeCreateBody {
  name: string;
  description: string;
  categories: string[];
  topics: string[];
  subTopics: string[];
  tags: string[];
  underlyingDataType: string;
  access: KnowledgeAccess;
  domain?: string;
}

export type KnowledgeUpdateBody = Partial<Pick<KnowledgeCreateBody, "name" | "description" | "categories" | "tags" | "domain" | "access">>;

export type KnowledgeReviewKind = "newFact" | "dispute" | "share" | "update";
export type KnowledgeReviewDecision = "approve" | "approveEdited" | "reject" | "keep" | "replace";

export interface KnowledgeReview {
  id: string;
  kind: KnowledgeReviewKind;
  state: string;
  claim: string;
  correctionTexts: string[];
  answerExcerpt?: string;
  companyKnowledge?: { id: string; name: string; contentExcerpt: string };
  requesterCount: number;
  requesterNames: string[];
  confirmationCount: number;
  firstRequestedAt: string;
  lastRequestedAt: string;
  revision?: number;
  textLength?: number;
}

export interface KnowledgeReviewListResponse {
  items: KnowledgeReview[];
  nextCursor?: string;
}

export interface KnowledgeReviewDecisionBody {
  decision: KnowledgeReviewDecision;
  editedText?: string;
  reason?: string;
  revision?: number;
}

export interface KnowledgeShareCopy {
  name: string;
  description: string;
  text: string;
}

export interface KnowledgeShareReviewContent {
  reviewID: string;
  revision: number;
  proposed: KnowledgeShareCopy;
  current?: KnowledgeShareCopy;
}
