import { Route, Routes } from "react-router-dom";
import { useDashboard } from "../../hooks/useDashboard";
import { useWorkspaces } from "../../hooks/useWorkspaces";
import { useUserContext } from "@hooks";
import { workspaceNodes } from "../../lib/workspaceSelection";
import { Menu } from "./Menu";
import { Cluster } from "./Cluster";
import { Chat } from "./Chat";
import { Settings } from "./Settings";
import { APIKeys } from "./Settings/APIKeys";
import { Workflows } from "./Workflows";
import { Skills } from "./Skills";
import { Team, TeamInvitationsBanner, TeamInvitationsProvider } from "./Team";
import { Usage } from "./Usage";
import { Intelligence } from "./Intelligence";
import { Knowledge } from "./Knowledge";
import { Governance } from "./Governance";
import { Billing } from "./Billing";
import { Workspace } from "./Workspace";
import { Cloud } from "./Cloud";
import { Activity } from "./Activity";
// import { Training } from "./Training";

const Dashboard = () => {
  const dashboard = useDashboard();

  const clusterID =
    dashboard.clusterStatus?.status === "online"
      ? dashboard.clusterStatus.cluster.clusterID
      : undefined;

  const clusterConnectionInfo =
    dashboard.clusterStatus?.status === "online"
      ? dashboard.clusterStatus.cluster.connectionInfo
      : undefined;

  const { user } = useUserContext();
  const workspaces = useWorkspaces(user?.id, clusterID ?? user?.clusterID);
  const teamWorkspace = workspaces.isDefault ? undefined : workspaces.selected;
  const activeClusterID = teamWorkspace ? teamWorkspace.clusterID : clusterID;
  const nodes = teamWorkspace ? workspaceNodes(teamWorkspace.nodes) : dashboard.nodes;

  return (
    <TeamInvitationsProvider>
      <Menu tabs={dashboard.tabs} workspaces={workspaces} />
      <TeamInvitationsBanner />
      <Routes key={teamWorkspace?.clusterID ?? "default"}>
        <Route path="/" element={<Cluster summaryCards={dashboard.summaryCards} nodes={nodes} isLoading={dashboard.isLoading} clusterConnectionInfo={teamWorkspace ? undefined : clusterConnectionInfo} clusterID={activeClusterID} hideSummary={!!teamWorkspace} />} />
        <Route path="chat" element={<Chat clusterID={activeClusterID} />} />
        <Route path="intelligence" element={<Intelligence summaryCards={dashboard.summaryCards} isLoading={dashboard.isLoading} />} />
        <Route path="workflows" element={<Workflows />} />
        <Route path="skills" element={<Skills />} />
        <Route path="team" element={<Team />} />
        <Route path="usage" element={<Usage />} />
        <Route path="knowledge" element={<Knowledge clusterID={activeClusterID} />} />
        <Route path="governance" element={<Governance />} />
        <Route path="activity" element={<Activity />} />
        <Route path="billing" element={<Billing />} />
        <Route path="workspace" element={<Workspace clusterID={activeClusterID} list={workspaces} />} />
        {/* <Route path="training" element={<Training />} /> */}
        <Route path="settings" element={<Settings valueCards={dashboard.valueCards} trustCards={dashboard.trustCards} extensions={dashboard.extensions} extensionTemplates={dashboard.extensionTemplates} isLoading={dashboard.isLoading} onRefresh={dashboard.refetch} clusterID={activeClusterID} />} />
        <Route path="api-keys" element={<APIKeys clusterID={activeClusterID} />} />
        <Route path="cloud" element={<Cloud clusterID={activeClusterID} />} />
      </Routes>
    </TeamInvitationsProvider>
  );
};

export default Dashboard;
