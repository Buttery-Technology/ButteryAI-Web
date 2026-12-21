import { Link } from "react-router-dom";
import { scrollToEnterprise } from "../shared";
import { StackUntangle } from "./StackUntangle";
import styles from "./HomeHero.module.scss";

const HomeHero = () => (
  <section className={styles.root} data-section="hero">
    <div className={styles.inner}>
      <h1 className={styles.title}>
        Build AI you can <span>control and trust</span>
      </h1>

      <div className={styles.visual}>
        <StackUntangle
          outro={
            <>
              <h2 className={styles.outroTitle}>
                Easy to build and <span>yours to control</span>
              </h2>
              <p className={styles.outroText}>
                Build AI from parts you can see: your rules, data, tools, models and approvals. It’s easy enough for
                anyone on your team to build with.
              </p>
              <div className={styles.actions}>
                <Link to="/download" className={styles.btnPrimary}>
                  Start building
                </Link>
                <button type="button" className={styles.btnGhost} onClick={scrollToEnterprise}>
                  For Enterprise
                </button>
              </div>
            </>
          }
        />
      </div>
    </div>
  </section>
);

export default HomeHero;
