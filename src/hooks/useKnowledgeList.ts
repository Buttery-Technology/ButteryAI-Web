import { useCallback, useEffect, useRef, useState } from "react";
import { LIST_KNOWLEDGE } from "../api";
import { requestOrg } from "../lib/orgRequest";
import { LIST_PAGE_SIZE, mergeByID, removeByID, reloadLimit, replaceByID } from "../lib/pagedList";
import type { KnowledgeItem, KnowledgeListResponse } from "../types/knowledge";

export function useKnowledgeList(search: string) {
  const [items, setItems] = useState<KnowledgeItem[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [moreError, setMoreError] = useState<string | null>(null);
  const sequence = useRef(0);
  const count = useRef(0);

  useEffect(() => {
    count.current = items.length;
  }, [items]);

  const load = useCallback(async (query: string, silent: boolean) => {
    const id = ++sequence.current;
    if (!silent) {
      setIsLoading(true);
      setItems([]);
      setTotal(0);
    }
    setIsLoadingMore(false);
    const limit = silent ? reloadLimit(count.current) : LIST_PAGE_SIZE;
    const result = await requestOrg<KnowledgeListResponse>(LIST_KNOWLEDGE({ search: query, limit }), {
      fallback: "Couldn't load knowledge.",
    });
    if (id !== sequence.current) return;
    setIsLoading(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setError(null);
    setMoreError(null);
    setItems(result.data?.items ?? []);
    setTotal(result.data?.total ?? 0);
  }, []);

  useEffect(() => {
    void load(search, false);
    return () => {
      sequence.current++;
    };
  }, [load, search]);

  const refresh = useCallback(() => load(search, true), [load, search]);

  const loadMore = useCallback(async () => {
    const id = ++sequence.current;
    setIsLoadingMore(true);
    setMoreError(null);
    const result = await requestOrg<KnowledgeListResponse>(LIST_KNOWLEDGE({ search, offset: count.current, limit: LIST_PAGE_SIZE }), {
      fallback: "Couldn't load more knowledge.",
    });
    if (id !== sequence.current) return;
    setIsLoadingMore(false);
    if (!result.ok) {
      setMoreError(result.message);
      return;
    }
    setItems((prev) => mergeByID(prev, result.data?.items ?? []));
    setTotal(result.data?.total ?? 0);
  }, [search]);

  const patchItem = useCallback((next: KnowledgeItem) => {
    setItems((prev) => replaceByID(prev, next));
  }, []);

  const dropItem = useCallback((id: string) => {
    setItems((prev) => removeByID(prev, id));
    setTotal((prev) => Math.max(0, prev - 1));
  }, []);

  return { items, total, isLoading, isLoadingMore, error, moreError, refresh, loadMore, patchItem, dropItem };
}
