import { useCallback, useEffect, useRef, useState } from "react";
import { LIST_CONVERSATIONS } from "../api";
import { CONVERSATION_PAGE_SIZE, mergeConversations, refreshLimit, removeConversation, updateConversationTitle } from "../lib/chatList";
import { requestOrg } from "../lib/orgRequest";
import type { ConversationListResponse, ConversationSummary } from "../types/api";

export function useConversationList() {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [moreError, setMoreError] = useState<string | null>(null);
  const sequence = useRef(0);
  const count = useRef(0);

  useEffect(() => {
    count.current = conversations.length;
  }, [conversations]);

  const refresh = useCallback(async () => {
    const id = ++sequence.current;
    const result = await requestOrg<ConversationListResponse>(LIST_CONVERSATIONS(0, refreshLimit(count.current)), {
      fallback: "Couldn't load your conversations.",
    });
    if (id !== sequence.current) return;
    setLoaded(true);
    setIsLoadingMore(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setError(null);
    setMoreError(null);
    setConversations(result.data?.conversations ?? []);
    setTotal(result.data?.total ?? 0);
  }, []);

  const loadMore = useCallback(async () => {
    const id = ++sequence.current;
    setIsLoadingMore(true);
    setMoreError(null);
    const result = await requestOrg<ConversationListResponse>(LIST_CONVERSATIONS(count.current, CONVERSATION_PAGE_SIZE), {
      fallback: "Couldn't load more conversations.",
    });
    if (id !== sequence.current) return;
    setIsLoadingMore(false);
    if (!result.ok) {
      setMoreError(result.message);
      return;
    }
    setConversations((prev) => mergeConversations(prev, result.data?.conversations ?? []));
    setTotal(result.data?.total ?? 0);
  }, []);

  const dropLocally = useCallback((id: string) => {
    setConversations((prev) => removeConversation(prev, id));
    setTotal((prev) => Math.max(0, prev - 1));
  }, []);

  const retitleLocally = useCallback((id: string, title: string) => {
    setConversations((prev) => updateConversationTitle(prev, id, title));
  }, []);

  useEffect(() => {
    void refresh();
    return () => {
      sequence.current++;
    };
  }, [refresh]);

  return { conversations, total, loaded, error, moreError, isLoadingMore, refresh, loadMore, dropLocally, retitleLocally };
}

export type ConversationListState = ReturnType<typeof useConversationList>;
