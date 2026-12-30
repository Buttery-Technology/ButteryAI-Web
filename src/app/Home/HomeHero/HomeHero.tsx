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
      <p className={styles.subtitle}>A tangle of AI tools is hard to trust. ButteryAI gives you one system instead.</p>

      <div className={styles.visual}>
        <StackUntangle
          outro={
            <>
              <h2 className={styles.outroTitle}>
                Easy to build and <span>yours to control</span>
              </h2>
              <p className={styles.outroText}>
                Build AI systems that know your work and do it with your tools, on models you choose.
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
