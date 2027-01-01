import { memberUpdateBody } from "./lib/teamAccess";
import type { TopUpPack } from "./types/usage";
import type { AnswerFeedbackBody } from "./types/governance";
import type { CloudManifest, CloudQuery } from "./lib/cloud";
import type { KnowledgeCreateBody, KnowledgeReviewDecisionBody, KnowledgeUpdateBody } from "./types/knowledge";
import type { ClusterAccess, ClusterRole, OrgAccess } from "./types/workspace";

export const BUTTERY_API_URL = import.meta.env.VITE_API_URL || "/api";

const cookieOptions = {
  credentials: "include" as RequestCredentials,
};

// SRP Auth
export const SRP_LOGIN = (email: string, clientPublicKey: string) => ({
  url: BUTTERY_API_URL + "/srp/login",
  options: {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, clientPublicKey }),
    ...cookieOptions,
  },
});

export const SRP_VERIFY = (clientProof: string) => ({
  url: BUTTERY_API_URL + "/srp/verify",
  options: {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientProof }),
    ...cookieOptions,
  },
});

export const SRP_REGISTER = (name: string, email: string, salt: string, verifier: string) => ({
  url: BUTTERY_API_URL + "/srp/register",
  options: {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, salt, verifier }),
    ...cookieOptions,
  },
});

// User
export const GET_CURRENT_USER = () => ({
  url: BUTTERY_API_URL + "/users/me",
  options: {
    method: "GET",
    ...cookieOptions,
  },
});

// Update Profile
export const UPDATE_PROFILE = (data: {
  name: string;
  country: string;
  industry?: string;
  purpose?: string;
  profileImageURL?: string;
}) => ({
  url: BUTTERY_API_URL + "/users",
  options: {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    ...cookieOptions,
  },
});

// Logout
export const LOGOUT = () => ({
  url: BUTTERY_API_URL + "/sso/logout",
  options: {
    method: "POST",
    ...cookieOptions,
  },
});

// Terms
export const GET_TERMS_STATUS = () => ({
  url: BUTTERY_API_URL + "/users/me/terms",
  options: {
    method: "GET",
    ...cookieOptions,
  },
});

export const ACCEPT_TERMS = (version: string) => ({
  url: BUTTERY_API_URL + "/users/me/terms",
  options: {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ version }),
    ...cookieOptions,
  },
});

export const GET_LATEST_RELEASE = () => ({
  url: BUTTERY_API_URL + "/releases/check/butteryai",
  options: {
    method: "GET",
  },
});

// Dashboard
export const GET_DASHBOARD = () => ({
  url: BUTTERY_API_URL + "/dashboard",
  options: {
    method: "GET",
    ...cookieOptions,
  },
});

// Nodes
export const GET_NODES = () => ({
  url: BUTTERY_API_URL + "/nodes",
  options: {
    method: "GET",
    ...cookieOptions,
  },
});

export const CREATE_NODE = (name: string, clusterID: string, access?: string, modelID?: string) => ({
  url: BUTTERY_API_URL + "/nodes",
  options: {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, clusterID, access, modelID }),
    ...cookieOptions,
  },
});

export const GET_NODE_DETAIL = (nodeId: string) => ({
  url: BUTTERY_API_URL + `/nodes/${nodeId}/detail`,
  options: {
    method: "GET",
    ...cookieOptions,
  },
});

export const UPDATE_NODE_AI_MODEL = (nodeId: string, data: Record<string, unknown>) => ({
  url: BUTTERY_API_URL + `/nodes/${nodeId}/ai-model`,
  options: {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    ...cookieOptions,
  },
});

export const UPDATE_NODE_EXTENSION = (nodeId: string, data: Record<string, unknown>) => ({
  url: BUTTERY_API_URL + `/nodes/${nodeId}/extension`,
  options: {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    ...cookieOptions,
  },
});

// Node Knowledge
export const GET_NODE_KNOWLEDGE = (nodeId: string) => ({
  url: BUTTERY_API_URL + `/nodes/${nodeId}/knowledge`,
  options: {
    method: "GET",
    ...cookieOptions,
  },
});

export const CREATE_NODE_KNOWLEDGE = (nodeId: string, data: {
  name: string;
  description: string;
  underlyingDataType: string;
  underlyingData?: string;
  underlyingDataURL?: string;
  categories?: string[];
  tags?: string[];
}) => ({
  url: BUTTERY_API_URL + `/nodes/${nodeId}/knowledge`,
  options: {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    ...cookieOptions,
  },
});

export const UNLINK_NODE_KNOWLEDGE = (nodeId: string, knowledgeId: string) => ({
  url: BUTTERY_API_URL + `/nodes/${nodeId}/knowledge/${knowledgeId}`,
  options: {
    method: "DELETE",
    ...cookieOptions,
  },
});

export const GET_KNOWLEDGE = (limit = 1) => ({
  url: BUTTERY_API_URL + `/knowledge?limit=${limit}`,
  options: {
    method: "GET" as const,
    ...cookieOptions,
  },
});

// Conversations
export const GET_CONVERSATIONS = (nodeID?: string) => ({
  url: BUTTERY_API_URL + "/conversations" + (nodeID ? `?nodeID=${nodeID}` : ""),
  options: {
    method: "GET",
    ...cookieOptions,
  },
});

export const CREATE_CONVERSATION = (title: string, opts?: { nodeID?: string; type?: "node" | "cluster" }) => ({
  url: BUTTERY_API_URL + "/conversations",
  options: {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, ...opts }),
    ...cookieOptions,
  },
});

export const GET_MESSAGES = (conversationId: string) => ({
  url: BUTTERY_API_URL + `/conversations/${conversationId}/messages`,
  options: {
    method: "GET",
    ...cookieOptions,
  },
});

export const CREATE_MESSAGE = (conversationId: string, content: string, authorType?: string) => ({
  url: BUTTERY_API_URL + `/conversations/${conversationId}/messages`,
  options: {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content, ...(authorType ? { authorType } : {}) }),
    ...cookieOptions,
  },
});

// Clusters
export const GET_CLUSTER = () => ({
  url: BUTTERY_API_URL + "/clusters",
  options: {
    method: "GET",
    ...cookieOptions,
  },
});

export const GET_MY_CLUSTERS = () => ({
  url: BUTTERY_API_URL + "/clusters/me",
  options: {
    method: "GET",
    ...cookieOptions,
  },
});

export const CREATE_CLUSTER = (body: { name: string; access: "open" }) => ({
  url: BUTTERY_API_URL + "/clusters",
  options: {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    ...cookieOptions,
  },
});

// API Keys
export const LIST_API_KEYS = (clusterID?: string) => ({
  url: BUTTERY_API_URL + "/api-keys" + (clusterID ? `?clusterID=${clusterID}` : ""),
  options: {
    method: "GET",
    ...cookieOptions,
  },
});

export const CREATE_API_KEY = (name: string, clusterID: string, role: string, expiresInDays: number | null) => ({
  url: BUTTERY_API_URL + "/api-keys",
  options: {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, clusterID, role, expiresInDays }),
    ...cookieOptions,
  },
});

export const REVOKE_API_KEY = (keyID: string) => ({
  url: BUTTERY_API_URL + `/api-keys/${keyID}`,
  options: {
    method: "DELETE",
    ...cookieOptions,
  },
});

export const REDEEM_CLUSTER_INVITE = (code: string) => ({
  url: BUTTERY_API_URL + "/clusters/redeem-invite",
  options: {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
    ...cookieOptions,
  },
});

export const CONNECT_TO_CLUSTER = (clusterID: string) => ({
  url: BUTTERY_API_URL + "/api-keys/connect",
  options: {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clusterID }),
    ...cookieOptions,
  },
});

export const QUERY_NODE = (conversationId: string, query: string, nodeId?: string) => ({
  url: BUTTERY_API_URL + `/conversations/${conversationId}/query`,
  options: {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, ...(nodeId ? { nodeId } : {}) }),
    ...cookieOptions,
  },
});

// AI Models
export const GET_AI_MODELS = (search?: string) => ({
  url: BUTTERY_API_URL + "/ai-models" + (search ? `?search=${encodeURIComponent(search)}` : ""),
  options: {
    method: "GET",
    ...cookieOptions,
  },
});

// Workflows
export const GET_WORKFLOWS = (limit?: number, offset?: number) => {
  const params = new URLSearchParams();
  if (limit) params.set("limit", String(limit));
  if (offset) params.set("offset", String(offset));
  const qs = params.toString();
  return {
    url: BUTTERY_API_URL + "/workflows" + (qs ? `?${qs}` : ""),
    options: { method: "GET" as const, ...cookieOptions },
  };
};

export const GET_WORKFLOW = (id: string) => ({
  url: BUTTERY_API_URL + `/workflows/${id}`,
  options: { method: "GET" as const, ...cookieOptions },
});

export const CREATE_WORKFLOW = (data: {
  name: string;
  description?: string;
  version?: string;
  triggerType?: string;
  access?: string;
}) => ({
  url: BUTTERY_API_URL + "/workflows",
  options: {
    method: "POST" as const,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      description: data.description ?? "",
      version: data.version ?? "1.0",
      triggerType: data.triggerType ?? "manual",
      access: data.access ?? "private",
      name: data.name,
    }),
    ...cookieOptions,
  },
});

export const UPDATE_WORKFLOW = (id: string, data: Record<string, unknown>) => ({
  url: BUTTERY_API_URL + `/workflows/${id}`,
  options: {
    method: "PUT" as const,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    ...cookieOptions,
  },
});

export const DELETE_WORKFLOW = (id: string) => ({
  url: BUTTERY_API_URL + `/workflows/${id}`,
  options: {
    method: "DELETE" as const,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ permanent: false }),
    ...cookieOptions,
  },
});

// --- Skills (Phase 11 — over the Phase 9 /api/skills endpoints) ---

export const GET_SKILLS = (limit?: number, offset?: number) => {
  const params = new URLSearchParams();
  if (limit) params.set("limit", String(limit));
  if (offset) params.set("offset", String(offset));
  const qs = params.toString();
  return {
    url: BUTTERY_API_URL + "/skills" + (qs ? `?${qs}` : ""),
    options: { method: "GET" as const, ...cookieOptions },
  };
};

export const GET_SKILL = (id: string) => ({
  url: BUTTERY_API_URL + `/skills/${id}`,
  options: { method: "GET" as const, ...cookieOptions },
});

export const CREATE_SKILL = (data: {
  body: string;
  title?: string;
  summary?: string;
  keywords?: string[];
  domain?: string;
  scope?: string;
}) => ({
  url: BUTTERY_API_URL + "/skills",
  options: {
    method: "POST" as const,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    ...cookieOptions,
  },
});

export const UPDATE_SKILL = (id: string, data: Record<string, unknown>) => ({
  url: BUTTERY_API_URL + `/skills/${id}`,
  options: {
    method: "PUT" as const,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    ...cookieOptions,
  },
});

export const DELETE_SKILL = (id: string) => ({
  url: BUTTERY_API_URL + `/skills/${id}`,
  options: {
    method: "DELETE" as const,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ permanent: false }),
    ...cookieOptions,
  },
});

// Workflow Steps
export const GET_WORKFLOW_STEPS = (workflowID: string) => ({
  url: BUTTERY_API_URL + `/workflows/${workflowID}/steps`,
  options: { method: "GET" as const, ...cookieOptions },
});

export const ADD_WORKFLOW_STEP = (workflowID: string, data: Record<string, unknown>) => ({
  url: BUTTERY_API_URL + `/workflows/${workflowID}/steps`,
  options: {
    method: "POST" as const,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      description: "",
      ...data,
    }),
    ...cookieOptions,
  },
});

export const UPDATE_WORKFLOW_STEP = (workflowID: string, stepID: string, data: Record<string, unknown>) => ({
  url: BUTTERY_API_URL + `/workflows/${workflowID}/steps/${stepID}`,
  options: {
    method: "PUT" as const,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    ...cookieOptions,
  },
});

export const DELETE_WORKFLOW_STEP = (workflowID: string, stepID: string) => ({
  url: BUTTERY_API_URL + `/workflows/${workflowID}/steps/${stepID}`,
  options: { method: "DELETE" as const, ...cookieOptions },
});

// User Extension Configs
export const GET_USER_EXTENSION_CONFIGS = () => ({
  url: BUTTERY_API_URL + "/user-extension-configs",
  options: {
    method: "GET",
    ...cookieOptions,
  },
});

export const GET_USER_EXTENSION_CONFIG = (provider: string) => ({
  url: BUTTERY_API_URL + `/user-extension-configs/${provider}`,
  options: {
    method: "GET",
    ...cookieOptions,
  },
});

export const SAVE_USER_EXTENSION_CONFIG = (data: {
  provider: string;
  mode: "platform" | "user";
  apiKey?: string;
  organizationID?: string;
  projectID?: string;
  adminKey?: string;
}) => ({
  url: BUTTERY_API_URL + "/user-extension-configs",
  options: {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    ...cookieOptions,
  },
});

// Organizations (team). Never send X-Buttery-Org; every non-GET carries Content-Type.
const jsonHeaders = { "Content-Type": "application/json" };

const orgPath = (orgID: string) => `${BUTTERY_API_URL}/organizations/${encodeURIComponent(orgID)}`;

const queryString = (params: Record<string, string | number | undefined | null>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
};

export const LIST_ORGANIZATIONS = () => ({
  url: BUTTERY_API_URL + "/organizations?personal=exclude&limit=200",
  options: { method: "GET" as const, ...cookieOptions },
});

export const GET_ORG_PERMISSIONS_ME = (orgID: string) => ({
  url: `${orgPath(orgID)}/permissions/me`,
  options: { method: "GET" as const, ...cookieOptions },
});

export const LIST_ORG_MEMBERS = (orgID: string, offset = 0, limit = 200) => ({
  url: `${orgPath(orgID)}/members${queryString({ limit, offset })}`,
  options: { method: "GET" as const, ...cookieOptions },
});

export const UPDATE_ORG_MEMBER = (orgID: string, userID: string, role: string, customRoleID?: string | null) => ({
  url: `${orgPath(orgID)}/members/${encodeURIComponent(userID)}`,
  options: {
    method: "PUT" as const,
    headers: jsonHeaders,
    body: JSON.stringify(memberUpdateBody(role, customRoleID)),
    ...cookieOptions,
  },
});

export const REMOVE_ORG_MEMBER = (orgID: string, userID: string) => ({
  url: `${orgPath(orgID)}/members/${encodeURIComponent(userID)}`,
  options: { method: "DELETE" as const, headers: jsonHeaders, ...cookieOptions },
});

export const LIST_ORG_ROLES = (orgID: string) => ({
  url: `${orgPath(orgID)}/roles`,
  options: { method: "GET" as const, ...cookieOptions },
});

export const CREATE_ORG_ROLE = (orgID: string, name: string, permissions: string[]) => ({
  url: `${orgPath(orgID)}/roles`,
  options: {
    method: "POST" as const,
    headers: jsonHeaders,
    body: JSON.stringify({ name, permissions }),
    ...cookieOptions,
  },
});

export const UPDATE_ORG_ROLE = (orgID: string, roleID: string, changes: { name?: string; permissions?: string[] }) => ({
  url: `${orgPath(orgID)}/roles/${encodeURIComponent(roleID)}`,
  options: {
    method: "PUT" as const,
    headers: jsonHeaders,
    body: JSON.stringify(changes),
    ...cookieOptions,
  },
});

export const DELETE_ORG_ROLE = (orgID: string, roleID: string) => ({
  url: `${orgPath(orgID)}/roles/${encodeURIComponent(roleID)}`,
  options: { method: "DELETE" as const, headers: jsonHeaders, ...cookieOptions },
});

const resourcePath = (orgID: string, type: string, resourceID: string) =>
  `${orgPath(orgID)}/resources/${encodeURIComponent(type)}/${encodeURIComponent(resourceID)}/grants`;

export const LIST_RESOURCE_GRANTS = (orgID: string, type: string, resourceID: string) => ({
  url: resourcePath(orgID, type, resourceID),
  options: { method: "GET" as const, ...cookieOptions },
});

export const CREATE_RESOURCE_GRANT = (orgID: string, type: string, resourceID: string, userID: string, permission: string) => ({
  url: resourcePath(orgID, type, resourceID),
  options: {
    method: "POST" as const,
    headers: jsonHeaders,
    body: JSON.stringify({ userID, permission }),
    ...cookieOptions,
  },
});

export const DELETE_RESOURCE_GRANT = (orgID: string, type: string, resourceID: string, grantID: string) => ({
  url: `${resourcePath(orgID, type, resourceID)}/${encodeURIComponent(grantID)}`,
  options: { method: "DELETE" as const, headers: jsonHeaders, ...cookieOptions },
});

export const LIST_ORG_GRANTS = (
  orgID: string,
  filter: { userID?: string; resourceType?: string; limit?: number; offset?: number } = {},
) => ({
  url: `${orgPath(orgID)}/grants${queryString({ limit: 50, ...filter })}`,
  options: { method: "GET" as const, ...cookieOptions },
});

export const LIST_GRANTABLE_RESOURCES = (
  orgID: string,
  type: string,
  query: { search?: string; limit?: number; offset?: number } = {},
) => ({
  url: `${orgPath(orgID)}/resources/${encodeURIComponent(type)}${queryString({ limit: 25, ...query })}`,
  options: { method: "GET" as const, ...cookieOptions },
});

export const GET_ORG_SEATS = (orgID: string) => ({
  url: `${orgPath(orgID)}/seats`,
  options: { method: "GET" as const, ...cookieOptions },
});

export const LIST_ORG_INVITATIONS = (orgID: string) => ({
  url: `${orgPath(orgID)}/invitations`,
  options: { method: "GET" as const, ...cookieOptions },
});

export const CREATE_ORG_INVITATION = (orgID: string, email: string, role: string) => ({
  url: `${orgPath(orgID)}/invitations`,
  options: {
    method: "POST" as const,
    headers: jsonHeaders,
    body: JSON.stringify({ email, role }),
    ...cookieOptions,
  },
});

export const REVOKE_ORG_INVITATION = (orgID: string, invitationID: string) => ({
  url: `${orgPath(orgID)}/invitations/${encodeURIComponent(invitationID)}`,
  options: { method: "DELETE" as const, headers: jsonHeaders, ...cookieOptions },
});

export const LIST_MY_TEAM_INVITATIONS = () => ({
  url: BUTTERY_API_URL + "/team/invitations",
  options: { method: "GET" as const, ...cookieOptions },
});

const teamInvitationReply = (invitationID: string, action: "accept" | "decline") => ({
  url: `${BUTTERY_API_URL}/team/invitations/${encodeURIComponent(invitationID)}/${action}`,
  options: { method: "POST" as const, headers: jsonHeaders, body: "{}", ...cookieOptions },
});

export const ACCEPT_TEAM_INVITATION = (invitationID: string) => teamInvitationReply(invitationID, "accept");

export const DECLINE_TEAM_INVITATION = (invitationID: string) => teamInvitationReply(invitationID, "decline");

// Usage and credits
export const GET_USAGE_SUMMARY = () => ({
  url: BUTTERY_API_URL + "/usage/tokens/summary",
  options: { method: "GET" as const, ...cookieOptions },
});

export const CREATE_TOP_UP_CHECKOUT = (pack: TopUpPack, successURL: string, cancelURL: string) => ({
  url: BUTTERY_API_URL + "/subscriptions/topup",
  options: {
    method: "POST" as const,
    headers: jsonHeaders,
    body: JSON.stringify({ pack, successURL, cancelURL }),
    ...cookieOptions,
  },
});

const withJSON = (method: "POST" | "PUT" | "DELETE", body?: unknown) => ({
  method,
  headers: jsonHeaders,
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  ...cookieOptions,
});
const softDelete = () => withJSON("DELETE", { permanent: false });
const getOptions = { method: "GET" as const, ...cookieOptions };
const api = (path: string) => BUTTERY_API_URL + path;
const seg = encodeURIComponent;

// Conversations
export const LIST_CONVERSATIONS = (offset = 0, limit = 200) => ({
  url: api(`/conversations${queryString({ offset, limit, include: "preview" })}`),
  options: getOptions,
});

export const RENAME_CONVERSATION = (id: string, title: string) => ({
  url: api(`/conversations/${seg(id)}`),
  options: withJSON("PUT", { title }),
});

export const DELETE_CONVERSATION = (id: string) => ({ url: api(`/conversations/${seg(id)}`), options: softDelete() });

export const SEND_ANSWER_FEEDBACK = (body: AnswerFeedbackBody) => ({ url: api("/feedback"), options: withJSON("POST", body) });

// Knowledge
export const LIST_KNOWLEDGE = (query: { offset?: number; limit?: number; search?: string; category?: string; mine?: boolean } = {}) => ({
  url: api(
    `/knowledge${queryString({
      offset: query.offset ?? 0,
      limit: query.limit ?? 50,
      search: query.search?.trim() || undefined,
      category: query.category || undefined,
      mine: query.mine ? "true" : undefined,
    })}`,
  ),
  options: getOptions,
});

export const GET_KNOWLEDGE_ITEM = (id: string) => ({ url: api(`/knowledge/${seg(id)}`), options: getOptions });

export const CREATE_KNOWLEDGE = (body: KnowledgeCreateBody) => ({ url: api("/knowledge"), options: withJSON("POST", body) });

export const UPDATE_KNOWLEDGE = (id: string, changes: KnowledgeUpdateBody) => ({
  url: api(`/knowledge/${seg(id)}`),
  options: withJSON("PUT", changes),
});

export const DELETE_KNOWLEDGE = (id: string) => ({ url: api(`/knowledge/${seg(id)}`), options: softDelete() });

export const LIST_KNOWLEDGE_REVIEWS = (state: "open" | "approved" | "rejected" = "open", cursor?: string, limit = 50) => ({
  url: api(`/knowledge-reviews${queryString({ state, limit, cursor, includeShares: "true" })}`),
  options: getOptions,
});

export const GET_KNOWLEDGE_REVIEW_SHARE = (reviewID: string) => ({
  url: api(`/knowledge-reviews/${seg(reviewID)}/share`),
  options: getOptions,
});

export const DECIDE_KNOWLEDGE_REVIEW = (id: string, body: KnowledgeReviewDecisionBody) => ({
  url: api(`/knowledge-reviews/${seg(id)}/decision`),
  options: withJSON("POST", body),
});

// Access approvals
export const LIST_PENDING_APPROVALS = (orgID: string) => ({
  url: api(`/access-approval/org/${seg(orgID)}/pending${queryString({ limit: 100 })}`),
  options: getOptions,
});

export const DECIDE_ACCESS_REQUEST = (id: string, decision: "approve" | "deny", decisionReason?: string) => ({
  url: api(`/access-approval/${seg(id)}/${decision}`),
  options: withJSON("POST", decisionReason?.trim() ? { decisionReason: decisionReason.trim() } : {}),
});

export const GET_ERROR_DETAILS = (clusterID: string, reference: string) => ({
  url: api(`/clusters/${seg(clusterID)}/error-details/${seg(reference)}`),
  options: getOptions,
});

// Nodes and models
export const DELETE_NODE = (id: string) => ({ url: api(`/nodes/${seg(id)}`), options: softDelete() });

export const GET_AI_MODEL_CATALOG = () => ({ url: api("/ai-models/catalog"), options: getOptions });

// Plans and billing
export const GET_PLANS = () => ({ url: api("/subscriptions/plans"), options: getOptions });

export const GET_MY_SUBSCRIPTION = () => ({ url: api("/subscriptions/me"), options: getOptions });

export const CREATE_PLAN_CHECKOUT = (body: { priceId: string; successURL: string; cancelURL: string; quantity?: number }) => ({
  url: api("/subscriptions/checkout"),
  options: withJSON("POST", body),
});

export const CREATE_BILLING_PORTAL = (returnURL: string) => ({
  url: api("/subscriptions/portal"),
  options: withJSON("POST", { returnURL }),
});

export const SYNC_SUBSCRIPTION = () => ({ url: api("/subscriptions/sync-now"), options: withJSON("POST") });

export const UPDATE_SEATS = (newQuantity: number) => ({ url: api("/subscriptions/seats"), options: withJSON("PUT", { newQuantity }) });

export const SET_PRIMARY_ORG = (orgID: string) => ({ url: api(`/users/me/primary-org/${seg(orgID)}`), options: withJSON("PUT") });

export const CLEAR_PRIMARY_ORG = () => ({ url: api("/users/me/primary-org"), options: withJSON("DELETE") });

export const GET_ORG_USAGE_SUMMARY = (period?: string) => ({
  url: api(`/usage/tokens/org-summary${queryString({ period })}`),
  options: getOptions,
});

// Account
export const GET_USER = (id: string) => ({ url: api(`/users/${seg(id)}`), options: getOptions });

export const UPDATE_ACCOUNT = (changes: { name?: string; username?: string; country?: string; industry?: string; purpose?: string }) => ({
  url: api("/users"),
  options: withJSON("PUT", changes),
});

export const CHECK_USERNAME = (username: string) => ({ url: api(`/users/username-available/${seg(username)}`), options: getOptions });

export const DELETE_ACCOUNT = (userID: string) => ({ url: api(`/users/${seg(userID)}`), options: softDelete() });

export const LIST_EXTENSION_TEMPLATES = (category?: string) => ({
  url: api(`/extension-templates${queryString({ showAll: "true", category })}`),
  options: getOptions,
});

// Workspaces (clusters)
export const LIST_MY_ORGANIZATIONS = () => ({ url: api(`/organizations${queryString({ limit: 200 })}`), options: getOptions });

export const CREATE_WORKSPACE = (name: string, access: ClusterAccess = "restricted") => ({
  url: api("/clusters"),
  options: withJSON("POST", { name, access }),
});

export const UPDATE_WORKSPACE = (id: string, changes: { name?: string; access?: ClusterAccess }) => ({
  url: api(`/clusters/${seg(id)}`),
  options: withJSON("PUT", changes),
});

export const DELETE_WORKSPACE = (id: string) => ({ url: api(`/clusters/${seg(id)}`), options: softDelete() });

export const LIST_WORKSPACE_MEMBERS = (id: string, offset = 0, limit = 200) => ({
  url: api(`/clusters/${seg(id)}/members${queryString({ limit, offset })}`),
  options: getOptions,
});

export const UPDATE_WORKSPACE_MEMBER = (id: string, userID: string, changes: { role?: ClusterRole; isDefault?: boolean; order?: number }) => ({
  url: api(`/clusters/${seg(id)}/members/${seg(userID)}`),
  options: withJSON("PUT", changes),
});

export const REMOVE_WORKSPACE_MEMBER = (id: string, userID: string) => ({
  url: api(`/clusters/${seg(id)}/members/${seg(userID)}`),
  options: withJSON("DELETE"),
});

export const LIST_WORKSPACE_INVITES = (id: string) => ({ url: api(`/clusters/${seg(id)}/invites`), options: getOptions });

export const CREATE_WORKSPACE_INVITE = (id: string, body: { role?: ClusterRole; maxUses?: number; expiresInHours?: number }) => ({
  url: api(`/clusters/${seg(id)}/invites`),
  options: withJSON("POST", body),
});

export const REVOKE_WORKSPACE_INVITE = (id: string, inviteID: string) => ({
  url: api(`/clusters/${seg(id)}/invites/${seg(inviteID)}`),
  options: withJSON("DELETE"),
});

// Organizations
export const CREATE_ORGANIZATION = (name: string, access: OrgAccess = "restricted") => ({
  url: api("/organizations"),
  options: withJSON("POST", { name, access }),
});

export const UPDATE_ORGANIZATION = (orgID: string, changes: { name?: string; access?: OrgAccess }) => ({
  url: orgPath(orgID),
  options: withJSON("PUT", changes),
});

export const DELETE_ORGANIZATION = (orgID: string) => ({ url: orgPath(orgID), options: softDelete() });

export const TRANSFER_ORGANIZATION = (orgID: string, newOwnerID: string) => ({
  url: `${orgPath(orgID)}/transfer`,
  options: withJSON("POST", { newOwnerID }),
});

// Buttery Cloud (owner-only; the query streams NDJSON only for an exact Accept match)
const cloudPath = (clusterID: string) => api(`/cloud/clusters/${seg(clusterID)}`);
const cloudDeploymentPath = (clusterID: string, deploymentID: string) => `${cloudPath(clusterID)}/deployments/${seg(deploymentID)}`;

export const GET_CLOUD = (clusterID: string) => ({ url: cloudPath(clusterID), options: getOptions });

export const CREATE_CLOUD_DEPLOYMENT = (clusterID: string, manifest: CloudManifest) => ({
  url: `${cloudPath(clusterID)}/deployments`,
  options: withJSON("POST", manifest),
});

export const STOP_CLOUD_DEPLOYMENT = (clusterID: string, deploymentID: string) => ({
  url: cloudDeploymentPath(clusterID, deploymentID),
  options: withJSON("DELETE"),
});

export const ISSUE_CLOUD_KEY = (clusterID: string, deploymentID: string) => ({
  url: `${cloudDeploymentPath(clusterID, deploymentID)}/key`,
  options: withJSON("POST", {}),
});

export const REVOKE_CLOUD_KEY = (clusterID: string, deploymentID: string) => ({
  url: `${cloudDeploymentPath(clusterID, deploymentID)}/key`,
  options: withJSON("DELETE"),
});

export const cloudQueryURL = (clusterID: string, deploymentID: string) => `${cloudDeploymentPath(clusterID, deploymentID)}/query`;

export const QUERY_CLOUD = (clusterID: string, deploymentID: string, body: CloudQuery) => ({
  url: cloudQueryURL(clusterID, deploymentID),
  options: { ...withJSON("POST", body), headers: { ...jsonHeaders, Accept: "application/x-ndjson" } },
});

export const GET_AUDIT_LEDGER = (query: Record<string, string | number | undefined | null>) => ({
  url: api(`/governance/audit/ledger${queryString(query)}`),
  options: getOptions,
});

export const VERIFY_AUDIT_CHAIN = (organizationId?: string) => ({
  url: api(`/governance/audit/verify${queryString({ organizationId: organizationId?.toLowerCase() })}`),
  options: getOptions,
});
