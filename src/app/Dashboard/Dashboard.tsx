import { Route, Routes } from "react-router-dom";
import { useDashboard } from "../../hooks/useDashboard";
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

  return (
    <TeamInvitationsProvider>
      <Menu tabs={dashboard.tabs} />
      <TeamInvitationsBanner />
      <Routes>
        <Route path="/" element={<Cluster summaryCards={dashboard.summaryCards} nodes={dashboard.nodes} isLoading={dashboard.isLoading} clusterConnectionInfo={clusterConnectionInfo} clusterID={clusterID} />} />
        <Route path="chat" element={<Chat clusterID={clusterID} />} />
        <Route path="intelligence" element={<Intelligence summaryCards={dashboard.summaryCards} isLoading={dashboard.isLoading} />} />
        <Route path="workflows" element={<Workflows />} />
        <Route path="skills" element={<Skills />} />
        <Route path="team" element={<Team />} />
        <Route path="usage" element={<Usage />} />
        <Route path="knowledge" element={<Knowledge clusterID={clusterID} />} />
        <Route path="governance" element={<Governance />} />
        <Route path="billing" element={<Billing />} />
        <Route path="workspace" element={<Workspace />} />
        {/* <Route path="training" element={<Training />} /> */}
        <Route path="settings" element={<Settings valueCards={dashboard.valueCards} trustCards={dashboard.trustCards} extensions={dashboard.extensions} extensionTemplates={dashboard.extensionTemplates} isLoading={dashboard.isLoading} onRefresh={dashboard.refetch} />} />
        <Route path="api-keys" element={<APIKeys clusterID={clusterID} />} />
      </Routes>
    </TeamInvitationsProvider>
  );
};

export default Dashboard;
