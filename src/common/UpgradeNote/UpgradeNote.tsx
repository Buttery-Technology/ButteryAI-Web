import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import styles from "./UpgradeNote.module.scss";

export const UpgradeNote = ({ children }: { children: ReactNode }) => (
  <p className={styles.note}>
    {children} <Link to="/dashboard/billing">Upgrade</Link>
  </p>
);
