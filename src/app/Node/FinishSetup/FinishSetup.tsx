import { useNavigate } from "react-router-dom";
import Cluster from "@assets/icons/cluster.svg?react";
import Settings from "@assets/icons/settings.svg?react";
import { nodePath } from "../../../lib/nodeRoute";
import styles from "./FinishSetup.module.scss";

interface Props {
  nodeID: string;
  hasExtension?: boolean;
}

const FinishSetup = ({ nodeID, hasExtension }: Props) => {
  const navigate = useNavigate();

  return (
    <section className={styles.root}>
      <p className={styles.heading}>Finish setup</p>
      <div className={styles.list}>
        <button
          className={styles.row}
          onClick={() => navigate(nodePath(nodeID, "settings"))}
        >
          <span className={styles.icon}>
            <Cluster />
          </span>
          <span className={styles.label}>
            Customize the AI model, knowledge, and training data
          </span>
          <span className={styles.arrow}>›</span>
        </button>
        {!hasExtension && (
          <button
            className={styles.row}
            onClick={() => navigate(nodePath(nodeID, "settings"))}
          >
            <span className={styles.icon}>
              <Settings />
            </span>
            <span className={styles.label}>Customize the hosting</span>
            <span className={styles.arrow}>›</span>
          </button>
        )}
      </div>
    </section>
  );
};

export { FinishSetup };
export default FinishSetup;
