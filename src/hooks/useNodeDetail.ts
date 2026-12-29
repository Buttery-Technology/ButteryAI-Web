import { useCallback, useEffect, useRef, useState } from "react";
import { GET_NODE_DETAIL } from "../api";
import { requestOrg } from "../lib/orgRequest";
import type { OrgErrorKind } from "../lib/teamAccess";
import type { NodeDetailResponse, SummaryCard, NodeResponse, NodeAction, NodeAIModel, NodeExtension } from "../types/api";

export interface NodeLoadFailure {
  kind: OrgErrorKind;
  status: number;
}

export function useNodeDetail(nodeId: string | undefined, initialNode?: NodeResponse | null) {
  const [node, setNode] = useState<NodeResponse | null>(initialNode ?? null);
  const [overviewCards, setOverviewCards] = useState<SummaryCard[]>([]);
  const [valueCards, setValueCards] = useState<SummaryCard[]>([]);
  const [trustCards, setTrustCards] = useState<SummaryCard[]>([]);
  const [actions, setActions] = useState<NodeAction[]>([]);
  const [aiModel, setAIModel] = useState<NodeAIModel | null>(null);
  const [nodeExtension, setNodeExtension] = useState<NodeExtension | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(nodeId));
  const [failure, setFailure] = useState<NodeLoadFailure | null>(null);
  const latestRequest = useRef(0);

  const fetchDetail = useCallback(async (id: string) => {
    const request = ++latestRequest.current;
    setIsLoading(true);
    setFailure(null);
    const result = await requestOrg<NodeDetailResponse>(GET_NODE_DETAIL(id));
    if (request !== latestRequest.current) return;
    if (!result.ok) {
      setFailure({ kind: result.kind, status: result.status });
      setIsLoading(false);
      return;
    }
    const data = result.data;
    setNode(data.node);
    setOverviewCards(data.overviewCards);
    setValueCards(data.valueCards);
    setTrustCards(data.trustCards);
    setActions(data.actions ?? []);
    setAIModel(data.aiModel ?? null);
    setNodeExtension(data.extension ?? null);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    if (nodeId) fetchDetail(nodeId);
    return () => {
      latestRequest.current++;
    };
  }, [nodeId, fetchDetail]);

  const refetch = useCallback(() => {
    if (nodeId) fetchDetail(nodeId);
  }, [nodeId, fetchDetail]);

  return { node, overviewCards, valueCards, trustCards, actions, aiModel, nodeExtension, isLoading, failure, refetch };
}
