import { useCallback, useEffect, useRef, useState } from "react";
import { DECIDE_KNOWLEDGE_REVIEW, GET_KNOWLEDGE_REVIEW_SHARE, LIST_KNOWLEDGE_REVIEWS } from "../api";
import { REVIEW_ALREADY_DECIDED } from "../lib/governanceView";
import { requestOrg } from "../lib/orgRequest";
import { mergeByID, reloadLimit, removeByID } from "../lib/pagedList";
import { isStaleRevision, outdatedShareKey, type ContentState } from "../lib/shareReview";
import type {
  KnowledgeReview,
  KnowledgeReviewDecisionBody,
  KnowledgeReviewListResponse,
  KnowledgeShareReviewContent,
} from "../types/knowledge";

export type ReviewsStatus = "loading" | "ready" | "unavailable";

const IDLE: ContentState = { status: "idle" };
const SHARE_LOAD_ERROR = "Couldn't load this share.";

export function useKnowledgeReviews() {
  const [items, setItems] = useState<KnowledgeReview[]>([]);
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  const [status, setStatus] = useState<ReviewsStatus>("loading");
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);
  const [contents, setContents] = useState<Record<string, ContentState>>({});
  const [staleIDs, setStaleIDs] = useState<ReadonlySet<string>>(new Set<string>());
  const sequence = useRef(0);
  const count = useRef(0);
  const shareSequences = useRef(new Map<string, number>());
  const reloadedShares = useRef(new Set<string>());

  useEffect(() => {
    count.current = items.length;
  }, [items]);

  const reload = useCallback(async (silent: boolean, limit?: number) => {
    const id = ++sequence.current;
    setIsLoadingMore(false);
    if (!silent) setStatus("loading");
    const result = await requestOrg<KnowledgeReviewListResponse>(LIST_KNOWLEDGE_REVIEWS("open", undefined, limit));
    if (id !== sequence.current) return;
    if (!result.ok) {
      if (!silent) setStatus("unavailable");
      return;
    }
    setItems(result.data?.items ?? []);
    setNextCursor(result.data?.nextCursor);
    setMoreError(null);
    setStatus("ready");
  }, []);

  useEffect(() => {
    void reload(false);
    return () => {
      sequence.current++;
    };
  }, [reload]);

  const loadMore = useCallback(async () => {
    if (!nextCursor) return;
    const id = ++sequence.current;
    setIsLoadingMore(true);
    setMoreError(null);
    const result = await requestOrg<KnowledgeReviewListResponse>(LIST_KNOWLEDGE_REVIEWS("open", nextCursor), {
      fallback: "Couldn't load more reviews.",
    });
    if (id !== sequence.current) return;
    setIsLoadingMore(false);
    if (!result.ok) {
      setMoreError(result.message);
      return;
    }
    setItems((prev) => mergeByID(prev, result.data?.items ?? []));
    setNextCursor(result.data?.nextCursor);
  }, [nextCursor]);

  const loadShare = useCallback(async (reviewID: string) => {
    const id = (shareSequences.current.get(reviewID) ?? 0) + 1;
    shareSequences.current.set(reviewID, id);
    setContents((prev) => ({ ...prev, [reviewID]: { status: "loading" } }));
    const result = await requestOrg<KnowledgeShareReviewContent>(GET_KNOWLEDGE_REVIEW_SHARE(reviewID), {
      fallback: SHARE_LOAD_ERROR,
    });
    if (id !== shareSequences.current.get(reviewID)) return;
    const next: ContentState = !result.ok
      ? { status: "failed", message: result.message }
      : result.data?.proposed
        ? { status: "ready", content: result.data }
        : { status: "failed", message: SHARE_LOAD_ERROR };
    setContents((prev) => ({ ...prev, [reviewID]: next }));
  }, []);

  const reloadShare = useCallback(
    async (reviewID: string) => {
      setStaleIDs((prev) => new Set(prev).add(reviewID));
      setContents((prev) => ({ ...prev, [reviewID]: { status: "loading" } }));
      // List first, so the new content is compared with the new row revision.
      await reload(true, reloadLimit(count.current));
      await loadShare(reviewID);
    },
    [reload, loadShare],
  );

  useEffect(() => {
    for (const review of items) {
      const key = outdatedShareKey(review, contents[review.id] ?? IDLE);
      if (key === null || reloadedShares.current.has(key)) continue;
      reloadedShares.current.add(key);
      void reloadShare(review.id);
    }
  }, [items, contents, reloadShare]);

  const decide = useCallback(
    async (reviewID: string, body: KnowledgeReviewDecisionBody) => {
      setStaleIDs((prev) => (prev.has(reviewID) ? new Set([...prev].filter((id) => id !== reviewID)) : prev));
      const result = await requestOrg(DECIDE_KNOWLEDGE_REVIEW(reviewID, body));
      if (result.ok) {
        setItems((prev) => removeByID(prev, reviewID));
        if (nextCursor) void reload(true);
      } else if (isStaleRevision(result)) {
        void reloadShare(reviewID);
      } else if (result.status === 409) {
        setItems((prev) => (result.message === REVIEW_ALREADY_DECIDED ? removeByID(prev, reviewID) : prev));
        void reload(true);
      }
      return result;
    },
    [nextCursor, reload, reloadShare],
  );

  return {
    items,
    nextCursor,
    status,
    isLoadingMore,
    moreError,
    loadMore,
    decide,
    refresh: () => reload(false),
    shareContent: (reviewID: string) => contents[reviewID] ?? IDLE,
    isShareStale: (reviewID: string) => staleIDs.has(reviewID),
    loadShare,
    reloadShare,
  };
}
