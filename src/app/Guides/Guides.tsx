import { Link } from "react-router-dom";
import { useDocumentTitle } from "@hooks";
import { NavBar } from "../NavBar";
import { HomeFooter } from "../Home/HomeFooter";
import { GUIDES, guidePath } from "./registry";
import styles from "./Guides.module.scss";

const Guides = () => {
  useDocumentTitle("Guides – ButteryAI");

  return (
    <>
      <NavBar />
      <main className={styles.root}>
        <div className={styles.content}>
          <header className={styles.header}>
            <p className={styles.eyebrow}>Guides</p>
            <h1 className={styles.title}>Get more out of ButteryAI</h1>
            <p className={styles.subtitle}>
              Step-by-step guides for working with your team, your knowledge and your AI specialists. The app calls
              specialists nodes, and the guides use the names you see on screen.
            </p>
          </header>
          <ul className={styles.cards}>
            {GUIDES.map((guide) => (
              <li key={guide.slug}>
                <Link to={guidePath(guide.slug)} className={styles.card}>
                  <span className={styles.cardEyebrow}>{guide.eyebrow}</span>
                  <span className={styles.cardTitle}>{guide.title}</span>
                  <span className={styles.cardText}>{guide.description}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </main>
      <HomeFooter />
    </>
  );
};

export default Guides;
