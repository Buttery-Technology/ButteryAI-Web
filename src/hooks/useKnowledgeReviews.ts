import { useCallback, useEffect, useRef, useState } from "react";
import { DECIDE_KNOWLEDGE_REVIEW, LIST_KNOWLEDGE_REVIEWS } from "../api";
import { REVIEW_ALREADY_DECIDED } from "../lib/governanceView";
import { requestOrg } from "../lib/orgRequest";
import { mergeByID, removeByID } from "../lib/pagedList";
import type {
  KnowledgeReview,
  KnowledgeReviewDecisionBody,
  KnowledgeReviewListResponse,
} from "../types/knowledge";

export type ReviewsStatus = "loading" | "ready" | "unavailable";

export function useKnowledgeReviews() {
  const [items, setItems] = useState<KnowledgeReview[]>([]);
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  const [status, setStatus] = useState<ReviewsStatus>("loading");
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);
  const sequence = useRef(0);

  const reload = useCallback(async (silent: boolean) => {
    const id = ++sequence.current;
    if (!silent) setStatus("loading");
    const result = await requestOrg<KnowledgeReviewListResponse>(LIST_KNOWLEDGE_REVIEWS("open"));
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

  const decide = useCallback(
    async (reviewID: string, body: KnowledgeReviewDecisionBody) => {
      const result = await requestOrg(DECIDE_KNOWLEDGE_REVIEW(reviewID, body));
      if (result.ok) {
        setItems((prev) => removeByID(prev, reviewID));
        if (nextCursor) void reload(true);
      } else if (result.status === 409) {
        setItems((prev) => (result.message === REVIEW_ALREADY_DECIDED ? removeByID(prev, reviewID) : prev));
        void reload(true);
      }
      return result;
    },
    [nextCursor, reload],
  );

  return { items, nextCursor, status, isLoadingMore, moreError, loadMore, decide, refresh: () => reload(false) };
}
