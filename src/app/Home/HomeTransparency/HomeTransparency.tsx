import { useState, type CSSProperties } from "react";
import { prefersReducedMotion, useInView } from "../shared";
import AnswerRecord from "./AnswerRecord";
import styles from "./HomeTransparency.module.scss";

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

const EYE = [
  "M1.8 10s3-5.6 8.2-5.6S18.2 10 18.2 10s-3 5.6-8.2 5.6S1.8 10 1.8 10z",
  "M10 7.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8z",
];
const LAYERS = ["M10 2.8 17.2 6.4 10 10 2.8 6.4z", "M2.8 10 10 13.6 17.2 10", "M2.8 13.6 10 17.2l7.2-3.6"];
const RETRY = ["M16.2 8A6.6 6.6 0 0 0 4.4 6.2", "M4 3.2v3.3h3.3", "M3.8 12a6.6 6.6 0 0 0 11.8 1.8", "M16 16.8v-3.3h-3.3"];
const EDIT = ["M13.4 3.8l2.8 2.8-8.6 8.6H4.8v-2.8z", "M11.6 5.6l2.8 2.8"];

const POINTS = [
  {
    title: "Open any answer",
    text: "See when it was asked, which AI took the request and why ButteryAI chose it.",
    icon: EYE,
  },
  {
    title: "Sources and scores",
    text: "Each record shows the sources an answer drew on, its scores and the actions it took.",
    icon: LAYERS,
  },
  {
    title: "Scored, and checked by your rules",
    text: "Our real-time metric system scores every answer. With your own rules on in a local cluster, a failing answer is noted or revised, up to three times, and the record shows what was caught.",
    icon: RETRY,
  },
  {
    title: "Know what to fix",
    text: "Each request goes to the AI that fits that kind of work, and past scores help choose between AIs that fit. Each record shows which knowledge an answer used, so you can fix or remove it.",
    icon: EDIT,
  },
];

const SUMMARY =
  "Example: an answer record in ButteryAI. The request, today at 9:41 AM: “Are we over budget on software this quarter? Update the forecast.” The answer: yes, once pending invoices are counted. Finance AI handled it because its specialties match the request. The answer drew on the software budget spreadsheet, vendor invoices and card transactions, and scored Good, with value 84% and trust 86%. It was retried once because a rule you added caught missing pending invoices. It updated the software forecast.";

const HomeTransparency = () => {
  const [reduced] = useState(prefersReducedMotion);
  const [revealRef, revealed] = useInView<HTMLDivElement>();
  const play = revealed || reduced;

  return (
    <section
      className={styles.root}
      data-section="transparency"
      id="transparency"
      aria-labelledby="transparency-title"
    >
      <div className={styles.header}>
        <span className={styles.eyebrow}>Inside every answer</span>
        <h2 id="transparency-title" className={styles.title}>
          Built-in transparency, <span>answers you can trust</span>.
        </h2>
        <p className={styles.subtitle}>
          Every completed answer keeps a record you can open. You see how each one came together: which AI
          took it, what it drew on and how it scored.
        </p>
      </div>

      <div ref={revealRef} className={styles.layout} data-play={on(play)}>
        <div className={`${styles.visual} ${styles.rise}`} aria-hidden="true">
          <AnswerRecord play={play} />
        </div>
        <p className={styles.srOnly}>{SUMMARY}</p>

        <ul className={styles.points}>
          {POINTS.map((p, i) => (
            <li key={p.title} className={`${styles.point} ${styles.reveal}`} style={at(0.3 + i * 0.12)}>
              <span className={styles.pointIcon}>
                <Icon d={p.icon} />
              </span>
              <div className={styles.pointText}>
                <h3 className={styles.pointTitle}>{p.title}</h3>
                <p className={styles.pointBody}>{p.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default HomeTransparency;
