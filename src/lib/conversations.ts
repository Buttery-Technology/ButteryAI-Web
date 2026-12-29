import type { ConversationSummary } from "../types/api";

export const SEALED_CONVERSATION_TITLE = "Private conversation";
export const UNTITLED_CONVERSATION_TITLE = "New Chat";

export function conversationTitle(conversation: Pick<ConversationSummary, "title" | "sealed">): string {
  if (conversation.sealed === "unreadable") return SEALED_CONVERSATION_TITLE;
  const title = conversation.title?.trim();
  return title ? title : UNTITLED_CONVERSATION_TITLE;
}

export function filterConversations<T extends Pick<ConversationSummary, "title" | "sealed" | "preview">>(conversations: T[], query: string): T[] {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return conversations;
  return conversations.filter((conversation) => {
    if (conversation.sealed === "unreadable") return false;
    const haystack = `${conversation.title ?? ""}\n${conversation.preview?.text ?? ""}`.toLocaleLowerCase();
    return haystack.includes(needle);
  });
}

export function queryIDOf(metadata: Record<string, unknown> | undefined): string | null {
  const value = metadata?.queryId ?? metadata?.queryID;
  return typeof value === "string" && value.trim() ? value : null;
}
