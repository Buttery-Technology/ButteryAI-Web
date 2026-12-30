import type { ConversationSummary, MessageSummary } from "../types/api";
import { parseAuditMetadata, type AuditInfo } from "./auditMetadata";

export const CONVERSATION_PAGE_SIZE = 50;
export const CONVERSATION_MAX_PAGE = 200;
export const MESSAGE_PAGE_SIZE = 200;
export const DELETE_CONVERSATION_MESSAGE = "This will permanently delete this conversation and all its messages. This cannot be undone.";

export interface ChatEntry {
  sender: string;
  text: string;
  id?: string;
  queryID?: string;
  audit?: AuditInfo;
}

export function mergeConversations(current: ConversationSummary[], incoming: ConversationSummary[]): ConversationSummary[] {
  const seen = new Set(current.map((c) => c.id));
  const out = [...current];
  for (const conversation of incoming) {
    if (seen.has(conversation.id)) continue;
    seen.add(conversation.id);
    out.push(conversation);
  }
  return out;
}

export function hasMoreConversations(loaded: number, total: number): boolean {
  return total > loaded;
}

export function refreshLimit(loaded: number): number {
  return Math.min(CONVERSATION_MAX_PAGE, Math.max(CONVERSATION_PAGE_SIZE, loaded));
}

export function conversationActivity(conversation: Pick<ConversationSummary, "lastMessageAt" | "updatedAt" | "createdAt">): string | undefined {
  return conversation.lastMessageAt || conversation.updatedAt || conversation.createdAt;
}

export function conversationDate(value: string | undefined, now: Date = new Date()): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (days === 0) return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (days === 1) return "Yesterday";
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString(undefined, sameYear ? { month: "short", day: "numeric" } : { year: "numeric", month: "short", day: "numeric" });
}

export function messagesPageURL(baseURL: string, offset: number, limit: number = MESSAGE_PAGE_SIZE): string {
  return `${baseURL}${baseURL.includes("?") ? "&" : "?"}limit=${limit}&offset=${offset}`;
}

const QUERY_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function chatEntryFromMessage(message: MessageSummary): ChatEntry {
  const entry: ChatEntry = { sender: message.authorType === "user" ? "user" : "ai", text: message.content, id: message.id };
  const raw = message.metadata?.queryId ?? message.metadata?.queryID;
  if (entry.sender === "ai" && typeof raw === "string" && QUERY_ID.test(raw.trim())) entry.queryID = raw.trim();
  if (entry.sender === "ai") {
    const audit = parseAuditMetadata(message.metadata);
    if (audit) entry.audit = audit;
  }
  return entry;
}

export function updateConversationTitle(list: ConversationSummary[], id: string, title: string): ConversationSummary[] {
  return list.map((c) => (c.id === id ? { ...c, title } : c));
}

export function removeConversation(list: ConversationSummary[], id: string): ConversationSummary[] {
  return list.filter((c) => c.id !== id);
}
