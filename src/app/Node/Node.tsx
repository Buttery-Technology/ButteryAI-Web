import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useNodeCluster } from "../../hooks/useNodeCluster";
import { useNodeDetail } from "../../hooks/useNodeDetail";
import { nodeFailureDisplay, nodeInlineFailure, nodeLoadFailure, nodePath, parseNodeRoute, sameNodeID } from "../../lib/nodeRoute";
import type { NodeResponse, NetworkInfo } from "../../types/api";
import { Menu } from "./Menu";
import { NodeMessage } from "./NodeMessage";
import { Overview } from "./Overview";
import { Settings } from "./Settings";

interface RouterState {
  node?: NodeResponse;
  clusterConnectionInfo?: NetworkInfo;
  clusterID?: string;
}

const NodeView = ({ nodeID }: { nodeID: string }) => {
  const location = useLocation();
  const state = location.state as RouterState | null;
  const stateNode = state?.node && sameNodeID(state.node.id, nodeID) ? state.node : null;

  const { node, overviewCards, valueCards, trustCards, actions, aiModel, nodeExtension, isLoading, failure, refetch } = useNodeDetail(nodeID, stateNode);
  const cluster = useNodeCluster(nodeID, !state?.clusterID);
  const clusterID = state?.clusterID ?? cluster?.clusterID;
  const clusterConnectionInfo = state?.clusterConnectionInfo ?? cluster?.connectionInfo;

  const failureDisplay = nodeFailureDisplay(failure?.kind, Boolean(node));
  if (failure && failureDisplay === "page") {
    return <NodeMessage {...nodeLoadFailure(failure.kind)} onRetry={refetch} />;
  }

  return (
    <>
      <Menu node={node} isLoading={isLoading} nodeId={nodeID} />
      {failure && failureDisplay === "inline" && <NodeMessage {...nodeInlineFailure(failure.kind)} onRetry={refetch} inline />}
      <Routes>
        <Route path=":nodeId" element={<Navigate to={nodePath(nodeID)} replace />} />
        <Route path=":nodeId/overview" element={<Overview node={node} clusterID={clusterID} overviewCards={overviewCards} isLoadingDetail={isLoading} />} />
        <Route path=":nodeId/customize" element={<Navigate to={nodePath(nodeID, "settings")} replace />} />
        <Route path=":nodeId/settings" element={<Settings node={node} clusterConnectionInfo={clusterConnectionInfo} clusterID={clusterID} valueCards={valueCards} trustCards={trustCards} actions={actions} aiModel={aiModel} nodeExtension={nodeExtension} isLoadingDetail={isLoading} onRefetch={refetch} />} />
        <Route path="*" element={<NodeMessage {...nodeLoadFailure("not-found")} />} />
      </Routes>
    </>
  );
};

const Node = () => {
  const location = useLocation();
  const route = parseNodeRoute(location.pathname);
  if (route.kind === "root") return <Navigate to="/dashboard" replace />;
  if (route.kind === "legacy") return <NodeMessage {...nodeLoadFailure("not-found")} />;
  return <NodeView key={route.nodeID} nodeID={route.nodeID} />;
};

export default Node;
