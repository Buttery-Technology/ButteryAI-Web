import { Link, NavLink, useLocation } from "react-router-dom";
import { useUserContext } from "@hooks";
import butteryaiLogo from "@assets/logos/ButteryAI-Logo.svg";
import ArrowLeft from "@assets/icons/arrow-left.svg?react";
import House from "@assets/icons/house.svg?react";
import Settings from "@assets/icons/settings.svg?react";
import { nodePath } from "../../../lib/nodeRoute";
import { planLabel } from "../../../lib/plan";
import type { NodeResponse } from "../../../types/api";
import styles from "./Menu.module.scss";

function useActiveTab(): string {
  const { pathname } = useLocation();
  if (pathname.endsWith("/settings")) return "Settings";
  return "Overview";
}

interface Props {
  node: NodeResponse | null;
  isLoading: boolean;
  nodeId: string;
}

export const Menu = ({ node, isLoading, nodeId }: Props) => {
  const { user } = useUserContext();
  const tabName = useActiveTab();

  return (
    <header className={styles.root}>
      <Link to="/dashboard" className={styles.link}>
        <img src={butteryaiLogo} alt="ButteryAI" />
      </Link>
      <h1 className={styles.title}>
        {isLoading ? "Loading..." : (node?.name ?? "Node")}
        <Link to="/dashboard" className={styles.arrowLeft}>
          <ArrowLeft />
        </Link>
      </h1>
      <div className={styles.wrapper}>
        <p className={node?.isOnline ? styles.statusOnline : styles.statusOffline}>{node?.isOnline ? "Online" : "Offline"}</p>
        <p className={styles.plan}>{planLabel(user)}</p>
      </div>
      <ul className={styles.tabList}>
        <li>
          <NavLink
            to={nodePath(nodeId, "overview")}
            className={({ isActive }) => (isActive ? styles.active : "")}
          >
            <House />
          </NavLink>
        </li>
        <li>
          <NavLink
            to={nodePath(nodeId, "settings")}
            className={({ isActive }) => (isActive ? styles.active : "")}
          >
            <Settings />
          </NavLink>
        </li>
      </ul>
      <p className={styles.tabName}>{tabName}</p>
    </header>
  );
};

export default Menu;
