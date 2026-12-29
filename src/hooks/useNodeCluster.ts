import { useEffect, useState } from "react";
import { GET_MY_CLUSTERS } from "../api";
import { clusterForNode, type NodeClusterMatch } from "../lib/nodeRoute";
import { requestOrg } from "../lib/orgRequest";

export function useNodeCluster(nodeID: string, enabled: boolean): NodeClusterMatch | undefined {
  const [cluster, setCluster] = useState<NodeClusterMatch | undefined>(undefined);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    requestOrg<unknown>(GET_MY_CLUSTERS()).then((result) => {
      if (cancelled || !result.ok) return;
      setCluster(clusterForNode(result.data, nodeID) ?? undefined);
    });
    return () => {
      cancelled = true;
    };
  }, [nodeID, enabled]);

  return cluster;
}
