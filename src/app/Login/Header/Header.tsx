import { Link } from "react-router-dom";
import butteryai from "@assets/logos/ButteryAI-Logo.svg";
import styles from "./Header.module.scss";

const Header = ({ mode }: { mode: "login" | "signup" }) => (
  <header className={styles.root}>
    <Link to="/" className={styles.link}>
      <img src={butteryai} alt="ButteryAI" />
    </Link>
    <h1 className={styles.title}>
      {mode === "signup" ? (
        <>
          <span>Create</span> your account.
        </>
      ) : (
        <>
          <span>Welcome</span> to the Buttery AI.
        </>
      )}
    </h1>
    <p className={styles.subtitle}>Let's create something awesome together!</p>
  </header>
);

export default Header;
