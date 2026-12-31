import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import butteryaiLogo from "@assets/logos/ButteryAI-Logo.svg";
import { prefersReducedMotion, useInView } from "../shared";
import styles from "./HomeKnowledge.module.scss";

type Kind = "doc" | "page" | "scan";

const at = (seconds: number) => ({ "--d": `${seconds}s` }) as CSSProperties;
const on = (v: boolean) => (v ? "1" : "0");

const Icon = ({ d, viewBox = "0 0 20 20", className }: { d: string[]; viewBox?: string; className?: string }) => (
  <svg
    className={className}
    viewBox={viewBox}
    fill="none"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {d.map((p) => (
      <path key={p} d={p} />
    ))}
  </svg>
);

const FILES = ["M7 2.8h5.4l3 3V14H7z", "M12.2 2.9v3.1h3.1", "M4.6 6.2v10.9h8.2"];
const FUNNEL = ["M3.2 4h13.6l-5.3 6.2v5.6l-3-1.6v-4z"];
const LOOKUP = [
  "M10.4 17H4.2V3h6.4l3.2 3.2v2.4",
  "M10.4 3.1v3.2h3.3",
  "M13.4 10.6a2.9 2.9 0 1 0 0 5.8 2.9 2.9 0 0 0 0-5.8z",
  "M15.5 15.5l2.1 2.1",
];
const GAUGE = ["M3 14a7 7 0 0 1 14 0", "M10 14l3.4-3.8", "M10 12.8a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z"];
const TRASH = ["M4.2 6h11.6", "M8 6V4.2h4V6", "M5.8 6l.8 10.6h6.8l.8-10.6"];
const LOCK = ["M4.8 8.8h10.4v8.4H4.8z", "M7 8.8V6.4a3 3 0 0 1 6 0v2.4", "M10 12v1.6"];

const TEXT_FILE = ["M4.5 2.5h4.6L11.8 5.2v8.3H4.5z", "M9 2.6v2.8h2.7", "M6.6 8.4h3M6.6 10.8h3"];
const FOLDER = ["M2.5 4.4h3.6l1.4 1.5h6v6.6h-11z"];
const REMOVE = ["M2.4 3.6h7.2", "M4.8 3.6V2.4h2.4v1.2", "M3.4 3.6l.5 6h4.2l.5-6"];
const SOURCE_ICON: Record<Kind, string[]> = {
  doc: ["M3.3 1.8h3.5l2 2v6.4H3.3z", "M4.9 6.3h2.3M4.9 8.1h2.3"],
  page: [
    "M6 1.8a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4z",
    "M1.9 6h8.2",
    "M6 1.8C7.1 3 7.6 4.4 7.6 6S7.1 9 6 10.2C4.9 9 4.4 7.6 4.4 6S4.9 3 6 1.8z",
  ],
  scan: ["M2 4V2.4h1.6M8.4 2.4H10V4M10 8v1.6H8.4M3.6 9.6H2V8", "M3.8 6h4.4"],
};

const NOTES: { text: string; flag?: { text: string; tone: "warn" | "bad"; delay: number } }[] = [
  { text: "Refund window is 30 days" },
  { text: "Support: weekdays, 9 to 5" },
  { text: "Returns: old warehouse address", flag: { text: "where from?", tone: "warn", delay: 0.95 } },
  { text: "Invoices: card or bank transfer" },
  { text: "" },
  { text: "Refunds up to 60 days, no receipt", flag: { text: "which is right?", tone: "bad", delay: 1.2 } },
];

const FACTS: { fact: string; source: string; kind: Kind; uses: number; weak?: boolean }[] = [
  { fact: "Refunds are accepted within 30 days of delivery.", source: "Refund policy 2026.pdf", kind: "doc", uses: 1284 },
  { fact: "Support is open on weekdays, 9 to 5.", source: "Support handbook.docx", kind: "doc", uses: 962 },
  { fact: "Returns go to the returns center.", source: "Help center: Returns", kind: "page", uses: 418 },
  { fact: "Invoices can be paid by card or bank transfer.", source: "Scanned invoice.pdf", kind: "scan", uses: 237 },
  { fact: "Refunds are accepted up to 60 days.", source: "Old FAQ draft.docx", kind: "doc", uses: 31, weak: true },
];

const ORDER = [0, 4, 1, 2, 0, 3, 1, 4, 2, 0, 1, 3];
const TICK_MS = 1400;
const FIRST_MS = 2400;
const RESUME_MS = 900;

type Live = { uses: number[]; hits: number[] };

const startState = (): Live => ({
  uses: FACTS.map((f) => f.uses),
  hits: FACTS.map(() => 0),
});

const advance = (s: Live, n: number): Live => {
  const row = ORDER[(n - 1) % ORDER.length];
  return {
    uses: s.uses.map((v, i) => (i === row ? v + 1 : v)),
    hits: s.hits.map((v, i) => (i === row ? v + 1 : v)),
  };
};

const POINTS = [
  { title: "Bring any document", text: "PDFs, scans, Office files and whole folders.", icon: FILES },
  {
    title: "Only what’s needed",
    text: "Each answer pulls just the pieces it needs, not the whole pile.",
    icon: FUNNEL,
  },
  {
    title: "Every fact has a source",
    text: "Each fact records where it came from, and you can look it up any time.",
    icon: LOOKUP,
  },
  {
    title: "Counted every time it’s used",
    text: "Each time a source feeds an answer, its use is counted and the answer is scored.",
    icon: GAUGE,
  },
  {
    title: "Remove what’s wrong",
    text: "See which sources each answer used, and delete the ones that are wrong.",
    icon: TRASH,
  },
  {
    title: "Yours to keep",
    text: "Stored where ButteryAI runs. Copy it, back it up or delete it.",
    icon: LOCK,
  },
];

const SUMMARY =
  "Example: in most AI tools today, a plain knowledge.txt file says the refund window is 30 days in one line and 60 days in another, with nothing to say where either came from. With ButteryAI, the same facts each carry a source tag and a count of how often they have been used. The 60-day line comes from Old FAQ draft.docx, so you can see where it came from and remove it.";

const Lights = () => (
  <span className={styles.lights}>
    <span />
    <span />
    <span />
  </span>
);

const Notes = () => (
  <div className={styles.window}>
    <div className={styles.bar}>
      <Lights />
      <span className={styles.crumb}>
        <Icon d={TEXT_FILE} viewBox="0 0 16 16" className={styles.fileIcon} />
        <span className={styles.crumbText}>knowledge.txt</span>
      </span>
    </div>
    <div className={styles.text}>
      {NOTES.map((line, i) => (
        <p key={i} className={styles.textLine}>
          {line.text}
          {line.flag && (
            <span className={styles.flag} data-tone={line.flag.tone} style={at(line.flag.delay)}>
              <span className={styles.flagDot} />
              {line.flag.text}
            </span>
          )}
        </p>
      ))}
      <p className={styles.textLine}>
        <span className={styles.caret} />
      </p>
    </div>
  </div>
);

const Knowledge = ({ live, weakRef }: { live: Live; weakRef: RefObject<HTMLLIElement | null> }) => (
  <div className={styles.window}>
    <div className={styles.bar}>
      <Lights />
      <span className={styles.crumb}>
        <img className={styles.logo} src={butteryaiLogo} alt="" />
        <span className={styles.brand}>ButteryAI</span>
        <Icon className={styles.chevron} d={["M4.5 2.5 8 6l-3.5 3.5"]} viewBox="0 0 12 12" />
        <span className={styles.crumbText}>Knowledge</span>
      </span>
      <span className={styles.live}>
        <span className={styles.liveDot} />
        Live
      </span>
    </div>
    <div className={styles.kb} data-ticking={on(live.hits.some((h) => h > 0))}>
      <span className={styles.group}>
        <Icon d={FOLDER} viewBox="0 0 16 16" />
        Customer support
      </span>
      <ul className={styles.facts}>
        {FACTS.map((f, i) => (
          <li
            key={f.source}
            ref={f.weak ? weakRef : undefined}
            className={styles.fact}
            style={at(0.45 + i * 0.12)}
          >
            <span className={styles.factText}>{f.fact}</span>
            <span className={styles.meta}>
              <span className={styles.source}>
                <span className={styles.tag} style={at(0.9 + i * 0.16)}>
                  <Icon d={SOURCE_ICON[f.kind]} viewBox="0 0 12 12" />
                  {f.source}
                </span>
                {f.weak && (
                  <span className={styles.less}>
                    <Icon d={REMOVE} viewBox="0 0 12 12" />
                    Remove
                  </span>
                )}
              </span>
              <span className={styles.usage}>
                Used{" "}
                <b key={live.hits[i]} className={styles.count} data-hit={on(live.hits[i] > 0)}>
                  {live.uses[i].toLocaleString("en-US")}
                </b>{" "}
                times
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  </div>
);

const HomeKnowledge = () => {
  const [reduced] = useState(prefersReducedMotion);
  const [ref, revealed] = useInView<HTMLDivElement>();
  const [liveRef, onScreen] = useInView<HTMLLIElement>("0px 0px -20% 0px", false);
  const [live, setLive] = useState<Live>(startState);
  const tickRef = useRef(0);
  const revealedAt = useRef(0);
  const running = !reduced && revealed && onScreen;

  useEffect(() => {
    if (revealed) revealedAt.current = performance.now();
  }, [revealed]);

  useEffect(() => {
    if (!running) return;
    let interval = 0;
    const tick = () => {
      const n = ++tickRef.current;
      setLive((s) => advance(s, n));
    };
    const sinceReveal = performance.now() - revealedAt.current;
    const wait = tickRef.current ? RESUME_MS : Math.max(RESUME_MS, FIRST_MS - sinceReveal);
    const timeout = window.setTimeout(() => {
      tick();
      interval = window.setInterval(tick, TICK_MS);
    }, wait);
    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, [running]);

  return (
    <section className={styles.root} data-section="knowledge" id="knowledge">
      <div className={styles.header}>
        <span className={styles.eyebrow}>Knowledge</span>
        <h2 className={styles.title}>
          Knowledge that <span>knows its sources</span>.
        </h2>
        <p className={styles.subtitle}>
          Most AI tools keep what they know in a plain text file. The model reads all of it, nothing says where a fact
          came from, and a bad source keeps showing up in answers. ButteryAI records where each piece of knowledge came
          from and which answers used it.
        </p>
      </div>

      <div ref={ref} className={styles.layout} data-play={on(revealed || reduced)}>
        <div className={styles.visual} data-live={on(running)} aria-hidden="true">
          <div className={`${styles.col} ${styles.rise}`} style={at(0)}>
            <span className={styles.caption}>Most AI tools today</span>
            <Notes />
          </div>
          <div className={`${styles.col} ${styles.rise}`} style={at(0.15)}>
            <span className={styles.caption} data-tone="brand">
              With ButteryAI
            </span>
            <Knowledge live={live} weakRef={liveRef} />
          </div>
        </div>
        <p className={styles.srOnly}>{SUMMARY}</p>

        <ul className={styles.points}>
          {POINTS.map((p, i) => (
            <li key={p.title} className={`${styles.point} ${styles.reveal}`} style={at(0.3 + i * 0.1)}>
              <span className={styles.pointIcon}>
                <Icon d={p.icon} />
              </span>
              <p className={styles.pointText}>
                <b>{p.title}</b> {p.text}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default HomeKnowledge;
