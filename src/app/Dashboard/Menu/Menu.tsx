import { useEffect, useRef } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useOrganizations, useUserContext } from "@hooks";
import butteryaiLogo from "@assets/logos/ButteryAI-Logo.svg";
import Cluster from "@assets/icons/cluster.svg?react";
import Chat from "@assets/icons/chat.svg?react";
import Settings from "@assets/icons/settings.svg?react";
import WorkflowIcon from "@assets/icons/workflow.svg?react";
import SkillsIcon from "@assets/icons/list-bullet.svg?react";
import TeamIcon from "@assets/icons/team.svg?react";
import UsageIcon from "@assets/icons/metrics.svg?react";
import IntelligenceIcon from "@assets/icons/intelligence.svg?react";
import KnowledgeIcon from "@assets/icons/book.svg?react";
import ApprovalsIcon from "@assets/icons/padlock.svg?react";
import ActivityIcon from "@assets/icons/clock.svg?react";
import { canSeeActivity } from "../../../lib/activity";
import { canApprove } from "../../../lib/dashboardAccess";
import { planLabel } from "../../../lib/plan";
import type { DashboardTab } from "../../../types/api";
import type { WorkspacesState } from "../../../hooks/useWorkspaces";
import { useTeamInvitations } from "../Team/TeamInvitationsContext";
import styles from "./Menu.module.scss";

const iconMap: Record<string, React.FC<React.SVGProps<SVGSVGElement>>> = {
  cluster: Cluster,
  chat: Chat,
  settings: Settings,
  workflow: WorkflowIcon,
  skills: SkillsIcon,
  team: TeamIcon,
  usage: UsageIcon,
  intelligence: IntelligenceIcon,
  knowledge: KnowledgeIcon,
  approvals: ApprovalsIcon,
  activity: ActivityIcon,
};

const defaultTabs: DashboardTab[] = [
  { id: "dashboard", label: "Dashboard", icon: "cluster", route: "/dashboard", order: 1 },
  { id: "workflows", label: "Workflows", icon: "workflow", route: "/dashboard/workflows", order: 5 },
  { id: "settings", label: "Settings", icon: "settings", route: "/dashboard/settings", order: 10 },
];

const SUB_ROUTES: [string, string][] = [
  ["/dashboard/api-keys", "settings"],
  ["/dashboard/cloud", "settings"],
  ["/dashboard/workspace", "settings"],
  ["/dashboard/billing", "usage"],
];


function useActiveTab(tabs: DashboardTab[]): string {
  const { pathname } = useLocation();

  // Match the most specific route first (longer routes take priority)
  const sorted = [...tabs].sort((a, b) => b.route.length - a.route.length);
  for (const tab of sorted) {
    if (tab.route === "/dashboard" && pathname === "/dashboard") return tab.label;
    if (tab.route !== "/dashboard" && pathname.startsWith(tab.route)) return tab.label;
  }

  for (const [prefix, id] of SUB_ROUTES) {
    if (!pathname.startsWith(prefix)) continue;
    const owner = tabs.find((t) => t.id === id);
    if (owner) return owner.label;
  }

  return tabs[0]?.label ?? "Dashboard";
}

interface Props {
  tabs?: DashboardTab[];
  workspaces?: WorkspacesState;
}

export const Menu = ({ tabs, workspaces }: Props) => {
  const { user, refreshUser } = useUserContext();
  const workflowTab: DashboardTab = { id: "workflows", label: "Workflows", icon: "workflow", route: "/dashboard/workflows", order: 5 };
  const skillsTab: DashboardTab = { id: "skills", label: "Skills", icon: "skills", route: "/dashboard/skills", order: 6 };
  const teamTab: DashboardTab = { id: "team", label: "Team", icon: "team", route: "/dashboard/team", order: 7 };
  const usageTab: DashboardTab = { id: "usage", label: "Usage", icon: "usage", route: "/dashboard/usage", order: 8 };
  const knowledgeTab: DashboardTab = { id: "knowledge", label: "Knowledge", icon: "knowledge", route: "/dashboard/knowledge", order: 4 };
  const approvalsTab: DashboardTab = { id: "governance", label: "Approvals", icon: "approvals", route: "/dashboard/governance", order: 9 };
  const showApprovals = canApprove(user?.orgPermissions);
  const activityTab: DashboardTab = { id: "activity", label: "Activity", icon: "activity", route: "/dashboard/activity", order: 9.5 };
  const { orgs } = useOrganizations();
  const { invitations } = useTeamInvitations();
  const requestedPlan = useRef(false);
  useEffect(() => {
    if (user && !user.subscription && !requestedPlan.current) {
      requestedPlan.current = true;
      void refreshUser();
    }
  }, [user, refreshUser]);
  const serverTabs = (tabs && tabs.length > 0 ? tabs : defaultTabs).filter((t) => iconMap[t.icon]);
  const baseTabs = (orgs.length > 0 || invitations.length > 0) && !serverTabs.find((t) => t.id === "team") ? [...serverTabs, teamTab] : serverTabs;
  const withWorkflows = baseTabs.find((t) => t.id === "workflows")
    ? baseTabs
    : [...baseTabs, workflowTab];
  const withSkills = withWorkflows.find((t) => t.id === "skills")
    ? withWorkflows
    : [...withWorkflows, skillsTab];
  const extras = [usageTab, knowledgeTab, ...(showApprovals ? [approvalsTab] : []), ...(canSeeActivity(user) ? [activityTab] : [])];
  const activeTabs = [...withSkills, ...extras.filter((extra) => !withSkills.find((t) => t.id === extra.id))].sort((a, b) => a.order - b.order);
  const tabLabel = useActiveTab(activeTabs);

  const isOnline = user?.isOnline ?? false;
  const firstName = user?.name?.split(" ")[0];

  return (
    <header className={styles.root}>
      <Link to="/dashboard" className={styles.link}>
        <img src={butteryaiLogo} alt="ButteryAI" />
      </Link>
      <h1 className={styles.title}>{firstName ? `Hi, ${firstName}` : "ButteryAI"}</h1>
      <div className={styles.wrapper}>
        <p className={styles.status}>{isOnline ? "Online" : "Offline"}</p>
        <Link to="/dashboard/billing" className={styles.plan} title="Plans & Billing">{planLabel(user)}</Link>
        {workspaces && workspaces.workspaces.length > 1 && (
          <label className={styles.workspace} title="Switch workspace">
            <span className={styles.srOnly}>Workspace</span>
            <select value={workspaces.selectedID ?? ""} onChange={(event) => workspaces.select(event.target.value)}>
              {workspaces.workspaces.map((workspace) => (
                <option key={workspace.clusterID} value={workspace.clusterID}>
                  {workspace.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {workspaces?.unavailable && (
        <div role="status" className={styles.notice}>
          <strong>Team workspace unavailable</strong>
          <span>Check your connection or ask the team owner to confirm your access.</span>
          <button type="button" onClick={workspaces.dismissUnavailable}>
            Dismiss
          </button>
        </div>
      )}
      <ul className={styles.tabList}>
        {activeTabs.map((tab) => {
          const Icon = iconMap[tab.icon];
          const isExact = tab.route === "/dashboard";

          return (
            <li key={tab.id}>
              <NavLink
                to={tab.route}
                end={isExact}
                className={tabLabel === tab.label ? styles.active : ""}
              >
                {Icon && <Icon />}
              </NavLink>
            </li>
          );
        })}
      </ul>
      <p className={styles.tabName}>{tabLabel}</p>
    </header>
  );
};

export default Menu;
