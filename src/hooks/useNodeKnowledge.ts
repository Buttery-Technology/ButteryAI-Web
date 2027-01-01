import { useCallback, useState } from "react";
import { GET_NODE_KNOWLEDGE, CREATE_NODE_KNOWLEDGE, UNLINK_NODE_KNOWLEDGE } from "../api";
import { knowledgeItems, type NodeKnowledgeBody } from "../lib/nodeKnowledge";
import { requestOrg } from "../lib/orgRequest";
import type { NodeKnowledge } from "../types/api";

export function useNodeKnowledge(nodeId?: string) {
  const [items, setItems] = useState<NodeKnowledge[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [planBlocked, setPlanBlocked] = useState(false);

  const fetchKnowledge = useCallback(async () => {
    if (!nodeId) return;
    setIsLoading(true);
    setError(null);
    try {
      const { url, options } = GET_NODE_KNOWLEDGE(nodeId);
      const res = await fetch(url, options);
      if (!res.ok) throw new Error("Failed to fetch knowledge");
      setItems(knowledgeItems(await res.json()));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load knowledge");
    } finally {
      setIsLoading(false);
    }
  }, [nodeId]);

  const addKnowledge = useCallback(async (body: NodeKnowledgeBody) => {
    if (!nodeId) return false;
    setError(null);
    const result = await requestOrg(CREATE_NODE_KNOWLEDGE(nodeId, body), { fallback: "Couldn’t add this file." });
    if (!result.ok) {
      if (result.code === "TIER_LIMIT_EXCEEDED") setPlanBlocked(true);
      else setError(result.message);
      return false;
    }
    await fetchKnowledge();
    return true;
  }, [nodeId, fetchKnowledge]);

  const removeKnowledge = useCallback(async (knowledgeId: string) => {
    if (!nodeId) return false;
    setError(null);
    try {
      const { url, options } = UNLINK_NODE_KNOWLEDGE(nodeId, knowledgeId);
      const res = await fetch(url, options);
      if (!res.ok) throw new Error("Failed to remove knowledge");
      setItems((prev) => prev.filter((k) => k.knowledgeID !== knowledgeId));
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove knowledge");
      return false;
    }
  }, [nodeId]);

  return { items, isLoading, error, planBlocked, fetchKnowledge, addKnowledge, removeKnowledge };
}
