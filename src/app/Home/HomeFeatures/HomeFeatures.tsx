import { useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { HEX_PATH, HEX_VIEWBOX, prefersReducedMotion, scrollToEnterprise, useInView } from "../shared";
import styles from "./HomeFeatures.module.scss";

const STEPS = [
  {
    name: "Intake",
    color: "#288ED2",
    glyph: ["M7.5 12.6h2.4l.9 1.4h2.4l.9-1.4h2.4", "M8.8 8h6.4l1.3 4.6v3.4h-9v-3.4z"],
    runs: "Reads the new customer’s details",
    mode: { label: "On its own", tone: "neutral" },
    did: "Read the new customer’s details",
  },
  {
    name: "Setup",
    color: "#755CBA",
    glyph: ["M7.6 9.6h5.2M15.6 9.6h.8", "M14.2 8.2v2.8", "M7.6 14.4h1.2M11.6 14.4h4.8", "M10.2 13v2.8"],
    runs: "Must include a billing contact",
    mode: { label: "Your check", tone: "blue" },
    did: "Your check caught a missing billing contact",
  },
  {
    name: "Welcome",
    color: "#0F9B81",
    glyph: ["M7.4 8.6h9.2v6.8H7.4z", "M7.6 9 12 12.4 16.4 9"],
    runs: "Drafts the welcome email for you to send",
    mode: { label: "Needs your OK", tone: "green" },
    did: "Drafted the welcome email",
  },
] as const;

const PEOPLE = [
  { initial: "M", tone: "blue", did: "Maya shared knowledge", what: "Pricing page" },
  { initial: "D", tone: "violet", did: "Diego shared knowledge", what: "Onboarding checklist" },
  { initial: "A", tone: "green", did: "Ana gave Sam access", what: "Sam can use the onboarding workflow" },
] as const;

const CHECK = ["M2.8 6.2 5 8.4l4.2-4.6"];

const vars = (v: Record<string, number>) => v as CSSProperties;

const Check = () => (
  <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {CHECK.map((p) => (
      <path key={p} d={p} />
    ))}
  </svg>
);

const Mark = ({ k, className }: { k: number; className?: string }) => (
  <svg className={`${styles.mark} ${className ?? ""}`} viewBox={HEX_VIEWBOX} aria-hidden="true">
    <path d={HEX_PATH} fill={STEPS[k].color} />
    <g
      transform="translate(33 18) scale(1.25) translate(-12 -12)"
      fill="none"
      stroke="#fff"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {STEPS[k].glyph.map((p) => (
        <path key={p} d={p} vectorEffect="non-scaling-stroke" />
      ))}
    </g>
  </svg>
);

const Avatar = ({ k, className }: { k: number; className?: string }) => (
  <span className={`${styles.avatar} ${className ?? ""}`} data-tone={PEOPLE[k].tone} aria-hidden="true">
    {PEOPLE[k].initial}
  </span>
);

const Tick = () => (
  <span className={styles.tick} role="img" aria-label="Done">
    <Check />
  </span>
);

const Row = ({ k, lead, title, note, end }: { k: number; lead: ReactNode; title: ReactNode; note: ReactNode; end?: ReactNode }) => (
  <div className={styles.row} style={vars({ "--k": k })}>
    {lead}
    <span className={styles.rowMain}>
      <span className={styles.rowTitle}>{title}</span>
      <span className={styles.rowNote}>{note}</span>
    </span>
    {end && <span className={styles.rowEnd}>{end}</span>}
  </div>
);

const Window = ({ top, children }: { top: ReactNode; children: ReactNode }) => (
  <div className={styles.window}>
    <div className={styles.bar} aria-hidden="true">
      <span className={styles.lights}>
        <span />
        <span />
        <span />
      </span>
      <span className={styles.barName}>Customer onboarding</span>
    </div>
    <div className={styles.body}>
      <div className={styles.top}>{top}</div>
      {children}
    </div>
  </div>
);

const Heading = ({ children }: { children: ReactNode }) => <span className={styles.topText}>{children}</span>;

const BuildView = () => (
  <Window
    top={
      <span className={styles.tabs}>
        {STEPS.map((s, k) => (
          <span key={s.name} className={styles.tab} data-on={k === 2 ? "1" : undefined} aria-hidden={k === 2 ? undefined : true}>
            <Mark k={k} className={styles.tabMark} />
            {s.name}
          </span>
        ))}
      </span>
    }
  >
    <div className={styles.field}>
      <span className={styles.fieldLabel}>Its job</span>
      <span className={styles.input}>
        Draft a friendly welcome email for each new customer.
        <span className={styles.caret} aria-hidden="true" />
      </span>
    </div>
    <div className={styles.field}>
      <span className={styles.fieldLabel}>Knowledge</span>
      <span className={styles.knows}>
        <span className={styles.chip} data-tone="neutral">
          Onboarding checklist
        </span>
        <span className={styles.chip} data-tone="neutral">
          Pricing page
        </span>
        <span className={styles.add} aria-hidden="true">
          + Add
        </span>
      </span>
    </div>
  </Window>
);

const RunView = () => (
  <Window top={<Heading>How each step runs</Heading>}>
    {STEPS.map((s, k) => (
      <Row
        key={s.name}
        k={k}
        lead={<Mark k={k} />}
        title={s.name}
        note={s.runs}
        end={
          <span className={styles.chip} data-tone={s.mode.tone}>
            {s.mode.label}
          </span>
        }
      />
    ))}
  </Window>
);

const RecordView = () => (
  <Window top={<Heading>The record</Heading>}>
    {STEPS.map((s, k) => (
      <Row
        key={s.name}
        k={k}
        lead={<Mark k={k} />}
        title={s.name}
        note={s.did}
        end={
          k === 1 ? (
            <span className={styles.chip} data-tone="amber">
              Revised once
            </span>
          ) : (
            <Tick />
          )
        }
      />
    ))}
  </Window>
);

const TeamView = () => (
  <Window
    top={
      <>
        <Heading>Shared with your team</Heading>
        <span className={styles.people}>
          {PEOPLE.map((p, k) => (
            <Avatar key={p.initial} k={k} />
          ))}
        </span>
      </>
    }
  >
    {PEOPLE.map((p, k) => (
      <Row key={p.initial} k={k} lead={<Avatar k={k} className={styles.rowAvatar} />} title={p.did} note={p.what} />
    ))}
  </Window>
);

const FEATURES = [
  {
    key: "build",
    title: "Build it in plain language.",
    text: "Describe the job and add what it needs to know. ButteryAI routes and runs the work.",
    View: BuildView,
  },
  {
    key: "run",
    title: "Run it your way.",
    text: "Add checks, and choose whether plans and handoffs wait for your OK.",
    View: RunView,
  },
  {
    key: "see",
    title: "See what it did.",
    text: "Each completed answer keeps a record of its steps, including what your checks caught.",
    View: RecordView,
  },
  {
    key: "share",
    title: "Share it with your team.",
    text: "Share knowledge with your team, and choose who can use each AI system, workflow, knowledge set or skill.",
    View: TeamView,
  },
];

const HomeFeatures = () => {
  const [reduced] = useState(prefersReducedMotion);
  const [ref, entered] = useInView<HTMLOListElement>();

  return (
    <section className={styles.root} data-section="features" id="features">
      <header className={styles.header}>
        <span className={styles.eyebrow}>Your AI system</span>
        <h2 className={styles.title}>
          Let AI do the whole job.
          <br />
          <span>You decide how.</span>
        </h2>
        <p className={styles.subtitle}>Here’s an example: an AI system that onboards a new customer.</p>
      </header>

      <ol ref={ref} className={styles.grid} data-in={reduced || entered ? "1" : "0"}>
        {FEATURES.map(({ key, title, text, View }, i) => (
          <li key={key} className={styles.item} style={vars({ "--i": i })}>
            <h3 className={styles.itemTitle}>{title}</h3>
            <p className={styles.itemText}>{text}</p>
            <View />
          </li>
        ))}
      </ol>

      <div className={styles.actions}>
        <Link to="/download" className={styles.btnPrimary}>
          Start building
        </Link>
        <button type="button" className={styles.btnGhost} onClick={scrollToEnterprise}>
          For Enterprise
        </button>
      </div>
    </section>
  );
};

export default HomeFeatures;
