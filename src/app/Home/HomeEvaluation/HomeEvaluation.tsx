import { useState, type CSSProperties, type RefObject } from "react";
import butteryaiLogo from "@assets/logos/ButteryAI-Logo.svg";
import { prefersReducedMotion, useInView } from "../shared";
import SpecialistMark from "../HomeShared/SpecialistMark";
import { useStageLoop } from "../HomeShared/useStageLoop";
import styles from "./HomeEvaluation.module.scss";

type Status = "hidden" | "checking" | "caught" | "retry" | "passed";

const TIMING = [700, 900, 1100, 1000, 1100, 1100, 1300, 1100];
const HOLD = 3400;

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

const STATUS: Record<Exclude<Status, "hidden">, { label: string; d: string[] }> = {
  checking: { label: "Checking", d: ["M2.6 8.6a3.4 3.4 0 0 1 6.8 0M6 8.6l1.7-2.1"] },
  caught: { label: "Caught", d: ["M6 2.9v3.9M6 9.1v.1"] },
  retry: { label: "Retried", d: ["M9.1 6.2A3.1 3.1 0 1 1 8.2 4M8.6 1.9v2.3H6.3"] },
  passed: { label: "Passed", d: ["M2.8 6.2 5 8.4l4.2-4.6"] },
};
const ORDER: Exclude<Status, "hidden">[] = ["checking", "caught", "retry", "passed"];

type Severity = "advisory" | "revise" | "blocking";

const SEVERITY: Record<Severity, string> = { advisory: "Advisory", revise: "Revise", blocking: "Blocking" };

const CHECKS: { name: string; severity: Severity; added?: boolean }[] = [
  { name: "Stays on topic", severity: "advisory" },
  { name: "Clear, friendly tone", severity: "advisory" },
  { name: "Says who approves bigger discounts", severity: "revise", added: true },
  { name: "Discounts over 15% need a sales lead", severity: "blocking", added: true },
];

const PLUS = ["M6 2.5v7M2.5 6h7"];
const ALERT = ["M8 1.6a6.4 6.4 0 1 0 0 12.8A6.4 6.4 0 0 0 8 1.6z", "M8 4.9v3.5M8 11v.1"];
const TARGET = ["M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14z", "M10 6.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z", "M10 9.6v.8"];
const SHIELD = ["M10 2.4l6 2.3v4.7c0 3.9-2.6 6.7-6 8.2-3.4-1.5-6-4.3-6-8.2V4.7z", "M7.4 10l1.8 1.8 3.4-3.6"];
const LIST = ["M4.5 5.5h11M4.5 10h11M4.5 14.5h6.5"];
const SLIDERS = ["M3.5 6h13M3.5 14h13", "M7.5 3.8v4.4M12.5 11.8v4.4"];

const POINTS = [
  {
    title: "Held to your rules",
    text: "Write the rules each AI’s answers are checked against, in your own words.",
    icon: TARGET,
  },
  {
    title: "Caught by your rules",
    text: "Choose what happens when an answer fails one: note it, send it back to revise, or hold it back.",
    icon: SHIELD,
  },
  {
    title: "Start from an example",
    text: "Pick an example rule, like “Separate facts from assumptions,” and edit it to fit. Rules run in local clusters.",
    icon: LIST,
  },
  {
    title: "Change it anytime",
    text: "When a policy changes, edit the rule. The next answer is checked against it.",
    icon: SLIDERS,
  },
];

const SUMMARY =
  "Example: Sales AI’s rules in ButteryAI. Two rules, stays on topic and clear, friendly tone, are advisory. Two more are added: says who approves bigger discounts, set to revise, and discounts over 15% need a sales lead, set to blocking. The revision limit is set to revise once. A customer asks for 20% off a two-year plan. The draft says yes. The topic and tone rules pass it, but the discount rule catches it, and the answer is sent back with the rule. The new answer offers 15% off, says going further needs the sales lead’s approval, and passes.";

const builtInFor = (s: number): Status => (s < 4 ? "hidden" : s === 4 ? "checking" : "passed");
const yoursFor = (s: number): Status =>
  s < 4 ? "hidden" : s <= 5 ? "checking" : s === 6 ? "caught" : s === 7 ? "retry" : "passed";

const Chips = ({ status }: { status: Status }) => (
  <span className={styles.chips}>
    {ORDER.map((k) => (
      <span key={k} className={styles.chip} data-tone={k} data-on={on(status === k)}>
        <Icon d={STATUS[k].d} viewBox="0 0 12 12" />
        {STATUS[k].label}
      </span>
    ))}
  </span>
);

const Settings = ({ s }: { s: number }) => (
  <div className={styles.settings}>
    <span className={styles.paneLabel}>Your rules</span>
    <ul className={styles.checks}>
      {CHECKS.map((c, i) => {
        const shown = !c.added || s >= i - 1;
        const tone = c.severity === "blocking" && s >= 6 ? (s >= 8 ? "good" : "bad") : "none";
        return (
          <li key={c.name} className={styles.check} data-shown={on(shown)} data-tone={tone}>
            <span className={styles.toggle} data-on={on(shown)} />
            <span className={styles.checkText}>
              <span className={styles.checkName}>{c.name}</span>
              <span className={styles.tags}>
                <span className={styles.tag} data-tone={c.severity}>
                  {SEVERITY[c.severity]}
                </span>
              </span>
            </span>
          </li>
        );
      })}
    </ul>
    <span className={styles.add} data-pressed={on(s === 1)}>
      <Icon d={PLUS} viewBox="0 0 12 12" />
      Add a rule
    </span>
    <div className={styles.bar2} data-set={on(s >= 2)}>
      <span className={styles.barHead}>
        <span className={styles.barLabel}>Revision limit</span>
        <span className={styles.barValue}>
          <span>No revisions</span>
          <span>Revise once</span>
        </span>
      </span>
      <span className={styles.barHint}>All rules share this limit.</span>
    </div>
  </div>
);

const Answer = ({ s, answerRef }: { s: number; answerRef: RefObject<HTMLDivElement | null> }) => {
  const builtIn = builtInFor(s);
  const yours = yoursFor(s);
  return (
    <div ref={answerRef} className={styles.answer}>
      <span className={styles.paneLabel}>Live answer</span>
      <p className={styles.request} data-on={on(s >= 3)}>
        <span className={styles.from}>Customer</span>
        Can you do 20% off if we sign for two years?
      </p>
      <div className={styles.reply} data-on={on(s >= 4)}>
        <SpecialistMark name="Sales" className={styles.mark} />
        <span className={styles.replyBody}>
          <span className={styles.who}>Sales AI</span>
          <span className={styles.swap}>
            <span className={styles.draft} data-state={yours}>
              Yes, we can do <span className={styles.flagged}>20% off</span> on a two-year plan.
            </span>
            <span className={styles.final} data-on={on(s >= 8)}>
              We can do <b>15% off</b> on a two-year plan. Going further needs our sales lead’s approval.
            </span>
          </span>
        </span>
      </div>
      <div className={styles.scores} data-on={on(s >= 4)}>
        <span className={styles.score}>
          <span className={styles.scoreName}>Topic and tone</span>
          <Chips status={builtIn} />
        </span>
        <span className={styles.score} data-yours="1">
          <span className={styles.scoreName}>Discount rules</span>
          <Chips status={yours} />
        </span>
        <span className={styles.swap}>
          <span className={styles.note} data-tone="caught" data-on={on(s === 6)}>
            Discounts over 15% need a sales lead.
          </span>
          <span className={styles.note} data-tone="retry" data-on={on(s === 7)}>
            Sent back with your rule.
          </span>
        </span>
      </div>
    </div>
  );
};

const HomeEvaluation = () => {
  const [reduced] = useState(prefersReducedMotion);
  const [ref, revealed] = useInView<HTMLDivElement>();
  const [loopRef, inView] = useInView<HTMLDivElement>("0px 0px -20% 0px", false);
  const s = useStageLoop(TIMING, HOLD, revealed && inView, reduced);
  const play = revealed || reduced;

  return (
    <section className={styles.root} data-section="evaluation" id="evaluation">
      <div className={styles.header}>
        <span className={styles.eyebrow}>Custom evaluation</span>
        <h2 className={styles.title}>
          You decide <span>what good looks like</span>.
        </h2>
        <p className={styles.subtitle}>
          Generic checks only catch generic mistakes. Your business has its own rules: the discounts you can offer, who
          approves bigger ones, the tone to use. Write up to eight rules for each AI, and choose what happens when an
          answer misses one.
        </p>
      </div>

      <div ref={ref} className={styles.layout} data-play={on(play)}>
        <div className={`${styles.window} ${styles.rise}`} aria-hidden="true" data-s={s}>
          <div className={styles.bar}>
            <span className={styles.lights}>
              <span />
              <span />
              <span />
            </span>
            <span className={styles.crumb}>
              <img className={styles.logo} src={butteryaiLogo} alt="" />
              <span className={styles.brand}>ButteryAI</span>
              <Icon className={styles.chevron} d={["M4.5 2.5 8 6l-3.5 3.5"]} viewBox="0 0 12 12" />
              <span className={`${styles.crumbText} ${styles.wideOnly}`}>Sales AI</span>
              <Icon className={`${styles.chevron} ${styles.wideOnly}`} d={["M4.5 2.5 8 6l-3.5 3.5"]} viewBox="0 0 12 12" />
              <span className={styles.crumbText}>Evaluation</span>
            </span>
          </div>
          <div className={styles.panes}>
            <Settings s={s} />
            <Answer s={s} answerRef={loopRef} />
          </div>
        </div>
        <p className={styles.srOnly}>{SUMMARY}</p>

        <p className={styles.tension} data-on={on(s >= 6)}>
          <Icon className={styles.tensionIcon} d={ALERT} viewBox="0 0 16 16" />
          Without your discount rule, the 20% offer goes out.
        </p>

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

export default HomeEvaluation;
