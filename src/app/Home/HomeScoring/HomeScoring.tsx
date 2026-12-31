import { useState, type CSSProperties } from "react";
import butteryaiLogo from "@assets/logos/ButteryAI-Logo.svg";
import { prefersReducedMotion, useInView } from "../shared";
import SpecialistMark from "../HomeShared/SpecialistMark";
import { useStageLoop } from "../HomeShared/useStageLoop";
import type { SpecialistName } from "../HomeShared/specialists";
import styles from "./HomeScoring.module.scss";

type Tone = "gray" | "blue" | "green" | "amber";

const TIMING = [1100, 2300, 1100, 2300, 1100];
const HOLD = 3400;

const PULSE = ["M1.5 6h2.2l1.3-3.2 2 6.4 1.3-3.2h2.2"];
const CHECK = ["M2.8 6.2 5 8.4l4.2-4.6"];

const ANSWERS: { ask: string; who: SpecialistName; tier: string; tone: Tone; value: number; trust: number }[] = [
  { ask: "Why was I charged twice this month?", who: "Support", tier: "Good", tone: "blue", value: 84, trust: 86 },
  { ask: "What changed in our market this week?", who: "Research", tier: "Excellent", tone: "green", value: 93, trust: 91 },
  { ask: "Summarize the March invoices.", who: "Finance", tier: "Moderate", tone: "amber", value: 70, trust: 64 },
];

const GRADES: { who: SpecialistName; label: string; tone: Tone; before: number; after: number }[] = [
  { who: "Support", label: "Good", tone: "green", before: 84, after: 85 },
  { who: "Research", label: "Good", tone: "green", before: 88, after: 89 },
  { who: "Finance", label: "Fair", tone: "amber", before: 78, after: 77 },
];

const POINTS = [
  {
    title: "Every answer is scored",
    text: "Each answer gets a value score and a trust score as soon as it’s done.",
    color: "#288ed2",
    icon: ["M4 19.5h16", "M7 16v-5", "M12 16V6.5", "M17 16v-8"],
  },
  {
    title: "Scores roll up for each AI",
    text: "Each AI gets a grade from the answers it has given, so you can see which ones do well.",
    color: "#0f9b81",
    icon: ["M12 3.5l7 3.5v5c0 4.2-3 7.4-7 8.5-4-1.1-7-4.3-7-8.5V7z", "M9 12.2l2.1 2.1L15.2 10"],
  },
  {
    title: "Scores help routing",
    text: "Each request goes to the AI set up for that kind of work. When two AIs fit, past scores help pick one.",
    color: "#755cba",
    icon: [
      "M3 12h5c2.4 0 3.1-1 4.3-3.1L13.5 7H20",
      "M8 12c2.4 0 3.1 1 4.3 3.1L13.5 17H20",
      "M17.5 4.5 20 7l-2.5 2.5",
      "M17.5 14.5 20 17l-2.5 2.5",
    ],
  },
  {
    title: "No eval pipeline to build",
    text: "Scoring comes built in, with no scoring code to write. After you change a model, document or rule, open a new answer to see its sources and scores.",
    color: "#d22839",
    icon: ["M8.5 8 4.5 12l4 4", "M15.5 8l4 4-4 4"],
  },
];

const POINT_OF = [0, 1, 2, 2, 3, 3];

const on = (v: boolean) => (v ? "1" : "0");

const Icon = ({ d, viewBox = "0 0 24 24", className }: { d: string[]; viewBox?: string; className?: string }) => (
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

const HomeScoring = () => {
  const [reduced] = useState(prefersReducedMotion);
  const [revealRef, revealed] = useInView<HTMLDivElement>();
  const [loopRef, inView] = useInView<HTMLDivElement>("0px 0px -20% 0px", false);
  const active = revealed && inView;
  const s = useStageLoop(TIMING, HOLD, active, reduced);

  const point = reduced ? -1 : POINT_OF[s];
  const current = Math.floor(s / 2);
  const scored = s % 2 === 1 || s === TIMING.length;
  const done = (i: number) => i < current || (i === current && scored);

  return (
    <section className={styles.root} data-section="scoring" id="technology">
      <div className={styles.header}>
        <span className={styles.eyebrow}>Our core technology</span>
        <h2 className={styles.title}>
          Scored on every answer, <span>not just once before launch</span>.
        </h2>
        <p className={styles.subtitle}>
          A test before launch is a snapshot. It goes stale as your policies, documents and models change. Our
          real-time metric system scores every answer while your AI works. You see how each answer and each AI
          scores, and past scores help choose between AIs that fit a request.
        </p>
      </div>

      <div ref={revealRef} className={styles.body} data-play={on(revealed || reduced)}>
        <div className={styles.stage}>
          <div className={styles.panel} aria-hidden="true" data-s={s} data-loop={on(active && !reduced)}>
            <div className={styles.bar}>
              <span className={styles.lights}>
                <span />
                <span />
                <span />
              </span>
              <img className={styles.logo} src={butteryaiLogo} alt="" />
              <span className={styles.brand}>ButteryAI</span>
              <Icon className={styles.chevron} d={["M4.5 2.5 8 6l-3.5 3.5"]} viewBox="0 0 12 12" />
              <span className={styles.crumb}>AI systems</span>
            </div>

            <div ref={loopRef} className={styles.latest}>
              <span className={styles.label}>Latest answer</span>
              <div className={styles.answers}>
                {ANSWERS.map((a, i) => {
                  const shown = current === i;
                  const ready = shown && scored;
                  return (
                    <div key={a.ask} className={styles.answer} data-on={on(shown)} data-scored={on(ready)}>
                      <span className={styles.ask}>{a.ask}</span>
                      <span className={styles.by}>
                        <span className={styles.byLabel}>Answered by</span>
                        <SpecialistMark name={a.who} className={`${styles.mark} ${styles.headMark}`} />
                        <span className={styles.who}>{a.who} AI</span>
                      </span>
                      <span className={styles.scoreLine}>
                        <span className={styles.state}>
                          <span className={styles.tag} data-tone="gray" data-on={on(!ready)}>
                            <Icon d={PULSE} viewBox="0 0 12 12" />
                            Scoring
                          </span>
                          <span className={styles.tag} data-tone={a.tone} data-on={on(ready)}>
                            <Icon d={CHECK} viewBox="0 0 12 12" />
                            {a.tier}
                          </span>
                        </span>
                        {(["Value", "Trust"] as const).map((name) => {
                          const v = name === "Value" ? a.value : a.trust;
                          return (
                            <span key={name} className={styles.metric}>
                              <span className={styles.metricHead}>
                                {name}
                                <b>{v}%</b>
                              </span>
                              <span className={styles.meter} style={{ "--v": v / 100 } as CSSProperties}>
                                <i />
                              </span>
                            </span>
                          );
                        })}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className={styles.kinds}>
              <span className={styles.kindsLabel}>By AI system</span>
              <ul className={styles.rows}>
                {GRADES.map((g, i) => (
                  <li key={g.who} className={styles.row} data-sel={on(current === i)}>
                    <SpecialistMark name={g.who} className={`${styles.mark} ${styles.rowMark}`} />
                    <span className={styles.rowLabel}>{g.who} AI</span>
                    <span className={styles.rowTags}>
                      <span className={styles.tag} data-tone={g.tone} data-on={on(!done(i))}>
                        {g.label} · {g.before}%
                      </span>
                      <span className={styles.tag} data-tone={g.tone} data-on={on(done(i))}>
                        {g.label} · {g.after}%
                      </span>
                      {current === i && scored && active && !reduced && <i key={s} className={styles.ping} />}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <p className={styles.srOnly}>
            Example: new answers arrive one at a time and each is scored. A billing question to Support AI is scored
            Good, with value 84% and trust 86%. A market question to Research AI is scored Excellent. An
            invoice summary from Finance AI is scored Moderate. After each answer, that AI’s grade in the list below
            updates: Support AI Good at 85%, Research AI Good at 89%, and Finance AI Fair at 77%.
          </p>
        </div>

        <ul className={styles.points}>
          {POINTS.map((item, i) => (
            <li
              key={item.title}
              className={styles.point}
              data-state={point === i ? "active" : "idle"}
              style={{ "--c": item.color, "--c-soft": `${item.color}1f`, "--d": `${0.1 + i * 0.08}s` } as CSSProperties}
            >
              <span className={styles.pointIcon}>
                <Icon d={item.icon} />
              </span>
              <div className={styles.pointText}>
                <h3 className={styles.pointTitle}>{item.title}</h3>
                <p className={styles.pointBody}>{item.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default HomeScoring;
