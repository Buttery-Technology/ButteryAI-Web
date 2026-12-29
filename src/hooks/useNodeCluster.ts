import { useEffect, useState } from "react";
import { GET_CLUSTER } from "../api";
import { requestOrg } from "../lib/orgRequest";
import type { NetworkInfo } from "../types/api";

interface NodeCluster {
  clusterID: string;
  connectionInfo?: NetworkInfo;
}

export function useNodeCluster(enabled: boolean): NodeCluster | undefined {
  const [cluster, setCluster] = useState<NodeCluster | undefined>(undefined);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    requestOrg<NodeCluster>(GET_CLUSTER()).then((result) => {
      if (!cancelled && result.ok && result.data?.clusterID) {
        setCluster({ clusterID: result.data.clusterID, connectionInfo: result.data.connectionInfo });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return cluster;
}
