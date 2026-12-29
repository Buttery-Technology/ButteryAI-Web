import styles from "../Team/Team.module.scss";

const Workspace = (_props: { clusterID?: string }) => (
  <section className={styles.root}>
    <header className={styles.header}>
      <h2>Workspace</h2>
    </header>
  </section>
);

export default Workspace;
