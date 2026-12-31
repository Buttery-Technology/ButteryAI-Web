import { type CSSProperties } from "react";
import { HEX_PATH, HEX_VIEWBOX, useInView } from "../shared";
import styles from "./HomeSystem.module.scss";

const SPOTS = [
  { x: 98, y: 62 },
  { x: 302, y: 62 },
  { x: 98, y: 238 },
  { x: 302, y: 238 },
] as const;

const LOOSE = [
  "M200 150 C 160 170, 190 70, 98 62",
  "M200 150 C 250 120, 230 40, 302 62",
  "M200 150 C 150 120, 170 250, 98 238",
  "M200 150 C 240 190, 250 230, 302 238",
] as const;

const PARTS = [
  {
    ask: "What did it do?",
    name: "A record per answer",
    status: "See its steps",
    tone: "neutral",
    color: "#755CBA",
    glyph: ["M10.6 8.6h5.4M10.6 12h5.4M10.6 15.4h5.4", "M8 8.6h.01M8 12h.01M8 15.4h.01"],
  },
  {
    ask: "Did it follow your rules?",
    name: "Rules you add",
    status: "Pass or fail",
    tone: "neutral",
    color: "#0F9B81",
    glyph: ["M12 6.6l4.4 1.7v3.4c0 2.9-1.9 5-4.4 5.9-2.5-.9-4.4-3-4.4-5.9V8.3z", "M10.1 11.9l1.4 1.4 2.5-2.7"],
  },
  {
    ask: "Does it match its sources?",
    name: "Source check",
    status: "You turn it on",
    tone: "blue",
    color: "#288ED2",
    glyph: ["M8.6 7h4.6l2.4 2.4V17H8.6z", "M13.2 7v2.4h2.4", "M10.4 12.4h3.4M10.4 14.6h3.4"],
  },
  {
    ask: "Will it ask before a plan runs?",
    name: "Your OK before a plan runs",
    status: "Waiting for you",
    tone: "amber",
    color: "#D12A89",
    glyph: ["M12 11.4a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z", "M8 17c.6-2.2 2.1-3.3 4-3.3s3.4 1.1 4 3.3"],
  },
] as const;

const CUBE = ["M10 2.6l6.4 3.7v7.4L10 17.4l-6.4-3.7V6.3z", "M3.6 6.3 10 10l6.4-3.7", "M10 10v7.4"];

const place = (x: number, y: number, k: number) =>
  ({ left: `${x / 4}%`, top: `${y / 3}%`, "--k": k }) as CSSProperties;

const Model = ({ lit }: { lit?: boolean }) => (
  <span className={styles.model} data-lit={lit ? "1" : "0"}>
    <svg className={styles.modelIcon} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round">
      {CUBE.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
    Model
  </span>
);

const Hex = ({ k }: { k: number }) => (
  <svg className={styles.hex} viewBox={HEX_VIEWBOX}>
    <path d={HEX_PATH} fill={PARTS[k].color} />
    <g
      transform="translate(33 18) scale(1.25) translate(-12 -12)"
      fill="none"
      stroke="#fff"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PARTS[k].glyph.map((d) => (
        <path key={d} d={d} vectorEffect="non-scaling-stroke" />
      ))}
    </g>
  </svg>
);

const LABEL =
  "On the left, an AI model on its own, with open questions: " +
  PARTS.map((p) => p.ask).join(" ") +
  " On the right, the same model in ButteryAI, connected to " +
  PARTS.map((p) => `${p.name} (${p.status})`).join(", ") +
  ".";

const HomeSystem = () => {
  const [ref, inView] = useInView<HTMLDivElement>();

  return (
    <section className={styles.root} data-section="system" id="system">
      <header className={styles.header}>
        <span className={styles.eyebrow}>Why a system</span>
        <h2 className={styles.title}>
          An AI model on its own just gives you answers. <span>ButteryAI lets you see and check its work.</span>
        </h2>
        <p className={styles.subtitle}>Same model. Follow what it did, and add your own checks on what it says.</p>
      </header>

      <div ref={ref} className={styles.figure} data-in={inView ? "1" : "0"} role="img" aria-label={LABEL}>
        <div className={styles.panel} data-kind="alone" aria-hidden="true">
          <span className={styles.panelHead}>An AI model on its own</span>
          <div className={styles.stage}>
            <svg className={styles.lines} viewBox="0 0 400 300">
              {LOOSE.map((d) => (
                <path key={d} className={styles.loose} d={d} />
              ))}
            </svg>
            {PARTS.map((p, k) => (
              <span key={p.ask} className={styles.ask} style={place(SPOTS[k].x, SPOTS[k].y, k)}>
                <span className={styles.askMark}>?</span>
                {p.ask}
              </span>
            ))}
            <span className={styles.center}>
              <Model />
            </span>
          </div>
        </div>

        <div className={styles.panel} data-kind="system" aria-hidden="true">
          <span className={styles.panelHead}>
            <svg className={styles.logo} viewBox={HEX_VIEWBOX}>
              <path d={HEX_PATH} />
            </svg>
            The same model in ButteryAI
          </span>
          <div className={styles.stage}>
            <svg className={styles.lines} viewBox="0 0 400 300">
              {SPOTS.map((s, k) => (
                <g key={k} style={{ "--k": k, color: PARTS[k].color } as CSSProperties}>
                  <line className={styles.spoke} x1="200" y1="150" x2={s.x} y2={s.y} />
                  <circle
                    className={styles.packet}
                    cx="200"
                    cy="150"
                    r="3.2"
                    style={{ "--dx": `${s.x - 200}px`, "--dy": `${s.y - 150}px` } as CSSProperties}
                  />
                </g>
              ))}
            </svg>
            {PARTS.map((p, k) => (
              <span key={p.name} className={styles.part} style={place(SPOTS[k].x, SPOTS[k].y, k)}>
                <Hex k={k} />
                <span className={styles.partText}>
                  <span className={styles.partName}>{p.name}</span>
                  <span className={styles.chip} data-tone={p.tone}>
                    {p.status}
                  </span>
                </span>
              </span>
            ))}
            <span className={styles.center}>
              <Model lit />
            </span>
          </div>
        </div>
      </div>
      <p className={styles.note}>In the ButteryAI Mac app. Rules and source check run only when you set them up.</p>
    </section>
  );
};

export default HomeSystem;
