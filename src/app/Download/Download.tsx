import { Link } from "react-router-dom";
import { useDocumentTitle } from "@hooks";
import { INFO_EMAIL } from "@common/contact";
import { NavBar } from "../NavBar";
import { useLatestRelease, type ReleaseState } from "./useLatestRelease";
import styles from "./Download.module.scss";

const TERMS_URL = "https://buttery.technology/terms";
const PRIVACY_URL = "https://buttery.technology/privacy";

const STEPS = [
  { title: "Open the download", text: "Open the ButteryAI .dmg file in your Downloads folder." },
  {
    title: "Drag it to Applications",
    text: "In the window that opens, drag ButteryAI onto the Applications folder. ButteryAI installs updates only from there.",
  },
  {
    title: "Sign in",
    text: "Open ButteryAI from Applications and continue with Google, or sign in with your ButteryAI email and password.",
  },
];

const DownloadIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 4v11" />
    <path d="m7 10.5 5 5 5-5" />
    <path d="M5 20h14" />
  </svg>
);

const formatSize = (bytes: number) => `${Math.max(1, Math.round(bytes / 1_000_000))} MB`;

const INVITE = "The Mac download isn't available right now. Check back soon.";

const Status = ({ state }: { state: ReleaseState }) => {
  if (state.status === "invite") return <>{INVITE}</>;
  if (state.status === "ready") {
    const { version, size } = state.release;
    return <>{size ? `Version ${version} · ${formatSize(size)}` : `Version ${version}`}</>;
  }
  if (state.status === "error") {
    return (
      <>
        We couldn’t find the download. Select Download for Mac to try again, or email{" "}
        <a href={`mailto:${INFO_EMAIL}`}>{INFO_EMAIL}</a> for a download link.
      </>
    );
  }
  return <>Finding the latest version…</>;
};

const Download = () => {
  useDocumentTitle("Download for Mac – ButteryAI");
  const { state, download } = useLatestRelease();

  const label = (
    <>
      <DownloadIcon />
      <span>Download for Mac</span>
    </>
  );

  return (
    <>
      <NavBar />

      <main className={styles.root}>
        <header className={styles.hero}>
          <h1 className={styles.title}>
            Download <span>ButteryAI</span> for Mac
          </h1>
          <p className={styles.subtitle}>Build AI systems from your knowledge, tools and rules on your Mac.</p>

          <div className={styles.action} data-cta="download" data-state={state.status}>
            {state.status === "invite" ? (
              <Link className={styles.button} to="/signup">
                Create an account
              </Link>
            ) : state.status === "ready" ? (
              <a className={styles.button} href={state.release.url}>
                {label}
              </a>
            ) : (
              <button type="button" className={styles.button} onClick={() => void download()}>
                {label}
              </button>
            )}
            <p className={state.status === "error" ? `${styles.status} ${styles.error}` : styles.status} role="status">
              <Status state={state} />
            </p>
          </div>

          <noscript>
            <style>{"[data-cta=download]{display:none}"}</style>
            <p className={styles.noscript}>
              Turn on JavaScript to download the latest version, or email{" "}
              <a href={`mailto:${INFO_EMAIL}`}>{INFO_EMAIL}</a> for a link.
            </p>
          </noscript>

          <p className={styles.requirements}>Requires a Mac with Apple silicon and macOS 26 or later.</p>
        </header>

        <div className={styles.details}>
          <section aria-labelledby="download-steps">
            <h2 id="download-steps" className={styles.sectionTitle}>
              After you download
            </h2>
            <ol className={styles.steps}>
              {STEPS.map((step, i) => (
                <li key={step.title} className={styles.step}>
                  <span className={styles.stepNumber} aria-hidden="true">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className={styles.stepTitle}>{step.title}</h3>
                    <p className={styles.stepText}>{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="download-account">
            <h2 id="download-account" className={styles.sectionTitle}>
              Your account
            </h2>
            <p className={styles.body}>
              New to ButteryAI? <Link to="/signup">Create an account with Google</Link>. Already have one?{" "}
              <Link to="/login">Sign in</Link> and open ButteryAI to continue.
            </p>
          </section>
        </div>

        <p className={styles.legal}>
          Read our{" "}
          <a href={TERMS_URL} target="_blank" rel="noreferrer">
            Terms of Service
          </a>{" "}
          and{" "}
          <a href={PRIVACY_URL} target="_blank" rel="noreferrer">
            Privacy Policy
          </a>
          .
        </p>
      </main>
    </>
  );
};

export default Download;
