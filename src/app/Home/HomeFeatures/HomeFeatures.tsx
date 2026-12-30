import { useEffect, useState, type CSSProperties, type FocusEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import butteryaiLogo from "@assets/logos/ButteryAI-Logo.svg";
import { HEX_PATH, HEX_VIEWBOX, prefersReducedMotion, scrollToEnterprise, useInView } from "../shared";
import styles from "./HomeFeatures.module.scss";

const FEATURES = [
  {
    tag: "Build",
    title: "Get whole tasks done.",
    text: "Build AI systems that use your tools to finish the job.",
    points: [
      ["Built from your parts.", "Your knowledge, tools, rules and approvals, in one system you can see."],
      [
        "Hand work along.",
        "Link one step to the next. You choose whether each hand-off runs on its own or waits for your approval.",
      ],
      ["Easy to start.", "Describe the job and add what your AI needs to know. ButteryAI runs the rest."],
    ],
    links: [{ to: "engines", label: "What ButteryAI handles" }],
  },
  {
    tag: "Control",
    title: "Scale up. Stay in charge.",
    text: "Add capacity as work grows, without the big bill.",
    points: [
      ["Control every layer.", "Set the knowledge, tools, rules, the model for each job and what needs your approval."],
      ["Local or cloud, on demand.", "Run models on your own hardware or in the cloud, and switch anytime."],
      ["Costs you steer.", "Credits only cover models Buttery runs for you. Local models and your own keys use none."],
    ],
    links: [
      { to: "assurance", label: "Control and trust" },
      { to: "how", label: "How it works" },
    ],
  },
  {
    tag: "Transparency",
    title: "See every step.",
    text: "See what your AI does and why, so you can stand behind every answer.",
    points: [
      ["Follow the work.", "Trace a task from request to answer, one hand-off at a time."],
      ["Know why.", "Who took each step, why it went there and how it scored."],
      [
        "Checks you set.",
        "Add checks and choose: get told about a weak answer, or let your AI revise it. Each revision stays in the record.",
      ],
    ],
    links: [{ to: "transparency", label: "Inside every answer" }],
  },
  {
    tag: "Together",
    title: "Bring your whole team.",
    text: "Share what you build with your team, and build on it together.",
    points: [
      ["Build side by side.", "Teammates add knowledge, rules and tools to the same AI system."],
      [
        "Choose who gets in.",
        "Give each teammate a role, then grant access by AI system, knowledge set, skill or workflow. Enterprise adds custom roles.",
      ],
      [
        "A record of changes.",
        "Owners and admins can open and export your organization’s audit history, so nobody has to guess who changed what.",
      ],
    ],
    links: [{ to: "how", label: "How it works" }],
  },
] as const;

const ALT =
  "Example: a ButteryAI window for a customer onboarding AI system with three steps: Intake, Setup and Welcome. The steps check off one by one until the task is done. Each step has a Local or Cloud switch, and you switch Setup to the cloud. A record shows why Intake and Welcome were chosen, that your check sent Setup back for one revision to fix a missing billing contact, and the answer’s score. One teammate adds a rule, another adds knowledge and a third gives another team access.";

const SCENES = [
  { crumb: "System", steps: [600, 900, 900, 900], hold: 2400 },
  { crumb: "Models", steps: [1000], hold: 2800 },
  { crumb: "Record", steps: [500, 800, 800, 900], hold: 2600 },
  { crumb: "Team", steps: [500, 800, 800], hold: 2600 },
];
const FINAL = SCENES.map((s) => s.steps.length);
const RESET_AFTER = 600;

const TEAM = [
  {
    name: "Intake",
    role: "Takes the request",
    why: "Chosen for its scores on new accounts",
    color: "#288ED2",
    glyph: ["M7.5 12.6h2.4l.9 1.4h2.4l.9-1.4h2.4", "M8.8 8h6.4l1.3 4.6v3.4h-9v-3.4z"],
  },
  {
    name: "Setup",
    role: "Sets up the account",
    why: "Your check caught a missing billing contact",
    color: "#755CBA",
    glyph: ["M7.6 9.6h5.2M15.6 9.6h.8", "M14.2 8.2v2.8", "M7.6 14.4h1.2M11.6 14.4h4.8", "M10.2 13v2.8"],
  },
  {
    name: "Welcome",
    role: "Drafts the welcome email",
    why: "Chosen for its scores on welcome emails",
    color: "#0F9B81",
    glyph: ["M7.4 8.6h9.2v6.8H7.4z", "M7.6 9 12 12.4 16.4 9"],
  },
] as const;

const PEOPLE = [
  { initial: "M", tone: "blue", did: "Maya added a rule", what: "Confirm the billing contact" },
  { initial: "D", tone: "violet", did: "Diego added knowledge", what: "Onboarding checklist" },
  { initial: "A", tone: "green", did: "Ana gave access", what: "Customer success can use this system" },
] as const;

const on = (v: boolean) => (v ? "1" : "0");
const vars = (v: Record<string, number>) => v as CSSProperties;
const stepState = (s: number, k: number) => (s > k + 1 ? "done" : s === k + 1 ? "active" : "idle");

const Icon = ({ d, viewBox, className, weight = 1.6 }: { d: string[]; viewBox: string; className?: string; weight?: number }) => (
  <svg
    className={className}
    viewBox={viewBox}
    fill="none"
    stroke="currentColor"
    strokeWidth={weight}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {d.map((p) => (
      <path key={p} d={p} />
    ))}
  </svg>
);

const CHECK = ["M2.8 6.2 5 8.4l4.2-4.6"];
const CHEVRON = ["M4.5 2.5 8 6l-3.5 3.5"];
const ARROW_DOWN = ["M6 2.5v7M3 6.6 6 9.6l3-3"];

const Mark = ({ k, className }: { k: number; className?: string }) => (
  <svg className={className} viewBox={HEX_VIEWBOX} aria-hidden="true">
    <path d={HEX_PATH} fill={TEAM[k].color} />
    <g
      transform="translate(33 18) scale(1.25) translate(-12 -12)"
      fill="none"
      stroke="#fff"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {TEAM[k].glyph.map((p) => (
        <path key={p} d={p} vectorEffect="non-scaling-stroke" />
      ))}
    </g>
  </svg>
);

const Avatar = ({ k, className }: { k: number; className?: string }) => (
  <span className={`${styles.avatar} ${className ?? ""}`} data-tone={PEOPLE[k].tone}>
    {PEOPLE[k].initial}
  </span>
);

const Row = ({ lead, title, note, end, state }: { lead: ReactNode; title: ReactNode; note: ReactNode; end?: ReactNode; state: string }) => (
  <div className={styles.row} data-state={state}>
    {lead}
    <span className={styles.rowMain}>
      <span className={styles.rowTitle}>{title}</span>
      <span className={styles.rowNote}>{note}</span>
    </span>
    {end && <span className={styles.rowEnd}>{end}</span>}
  </div>
);

const SystemScene = ({ s }: { s: number }) => (
  <>
    <div className={styles.top}>
      <span className={styles.topText}>Onboard a new customer</span>
      <span className={styles.status}>
        <span className={styles.chip} data-tone="blue" data-on={on(s < 4)}>
          Working
        </span>
        <span className={styles.chip} data-tone="green" data-on={on(s >= 4)}>
          <Icon d={CHECK} viewBox="0 0 12 12" weight={1.7} />
          Done
        </span>
      </span>
    </div>
    <div className={styles.rows}>
      {TEAM.map((t, k) => (
        <Row
          key={t.name}
          state={stepState(s, k)}
          lead={<Mark k={k} className={styles.rowMark} />}
          title={t.name}
          note={t.role}
          end={
            <span className={styles.state}>
              <Icon d={CHECK} viewBox="0 0 12 12" weight={1.8} />
            </span>
          }
        />
      ))}
    </div>
  </>
);

const RunScene = ({ s }: { s: number }) => (
  <>
    <div className={styles.top}>
      <span className={styles.topText}>You choose where each step runs</span>
    </div>
    <div className={styles.rows}>
      {TEAM.map((t, k) => {
        const cloud = k === 1 && s >= 1;
        return (
          <Row
            key={t.name}
            state="on"
            lead={<Mark k={k} className={styles.rowMark} />}
            title={t.name}
            note={
              <span className={styles.swap}>
                <span data-on={on(!cloud)}>Uses no credits</span>
                <span data-on={on(cloud)}>Scales on demand</span>
              </span>
            }
            end={
              <span className={styles.switch} data-cloud={on(cloud)}>
                <span className={styles.thumb} />
                <span className={styles.switchLocal}>Local</span>
                <span className={styles.switchCloud}>Cloud</span>
              </span>
            }
          />
        );
      })}
    </div>
  </>
);

const RecordScene = ({ s }: { s: number }) => (
  <>
    <div className={styles.top}>
      <span className={styles.topText}>Why each step ran</span>
      <span className={styles.score} data-on={on(s >= 4)}>
        Score
        <span className={styles.chip} data-tone="green" data-on="1">
          Strong
        </span>
      </span>
    </div>
    <div className={styles.rows}>
      {TEAM.map((t, k) => (
        <Row
          key={t.name}
          state={s > k ? "on" : "idle"}
          lead={<Mark k={k} className={styles.rowMark} />}
          title={t.name}
          note={t.why}
          end={
            k === 1 && (
              <span className={styles.chip} data-tone="neutral" data-on={on(s >= 2)}>
                Revised once
              </span>
            )
          }
        />
      ))}
    </div>
  </>
);

const TeamScene = ({ s }: { s: number }) => (
  <>
    <div className={styles.top}>
      <span className={styles.topText}>Shared with your team</span>
      <span className={styles.people}>
        {PEOPLE.map((p, k) => (
          <Avatar key={p.initial} k={k} />
        ))}
      </span>
    </div>
    <div className={styles.rows}>
      {PEOPLE.map((p, k) => (
        <Row
          key={p.initial}
          state={s > k ? "on" : "off"}
          lead={<Avatar k={k} className={styles.rowAvatar} />}
          title={p.did}
          note={p.what}
        />
      ))}
    </div>
  </>
);

const SCENE_VIEWS = [SystemScene, RunScene, RecordScene, TeamScene];

const isVisible = () => typeof document === "undefined" || document.visibilityState === "visible";

const jumpTo = (id: string) => (e: MouseEvent<HTMLAnchorElement>) => {
  const target = document.getElementById(id);
  if (!target) return;
  e.preventDefault();
  target.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
  target.focus({ preventScroll: true });
};

const HomeFeatures = () => {
  const [reduced] = useState(prefersReducedMotion);
  const [active, setActive] = useState(0);
  const [stages, setStages] = useState<number[]>(() => (reduced ? FINAL : FINAL.map(() => 0)));
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [pageVisible, setPageVisible] = useState(isVisible);
  const [enterRef, entered] = useInView<HTMLDivElement>();
  const [windowRef, windowInView] = useInView<HTMLDivElement>("0px", false);
  const stage = stages[active];
  const running = !reduced && pageVisible && windowInView;
  const paused = hovered || focused;

  useEffect(() => {
    const onChange = () => setPageVisible(isVisible());
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);

  useEffect(() => {
    if (!running) return;
    const { steps, hold } = SCENES[active];
    const playing = stage < steps.length;
    if (!playing && (paused || pinned)) return;
    const t = window.setTimeout(
      () => {
        if (playing) setStages((prev) => prev.map((v, j) => (j === active ? v + 1 : v)));
        else setActive((active + 1) % SCENES.length);
      },
      playing ? steps[stage] : hold,
    );
    return () => window.clearTimeout(t);
  }, [running, active, stage, paused, pinned]);

  useEffect(() => {
    if (reduced) return;
    const t = window.setTimeout(
      () => setStages((prev) => prev.map((v, j) => (j === active ? v : 0))),
      RESET_AFTER,
    );
    return () => window.clearTimeout(t);
  }, [reduced, active]);

  const hover = (i: number) => (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    setHovered(true);
    setActive(i);
  };

  const leaveList = (e: FocusEvent<HTMLOListElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
  };

  const pick = (i: number) => {
    setPinned(true);
    setActive(i);
  };

  return (
    <section className={styles.root} data-section="features" id="features">
      <header className={styles.header}>
        <span className={styles.eyebrow}>Your AI system</span>
        <h2 className={styles.title}>
          Build it. Control it.
          <br />
          <span>See it. Share it.</span>
        </h2>
        <p className={styles.subtitle}>
          For customer onboarding, you build an AI system that takes the request, sets up the account and drafts the
          welcome email. You set its rules and models, see every step and share it with your team.
        </p>
      </header>

      <div ref={enterRef} className={styles.flow} data-in={on(reduced || entered)}>
        <div ref={windowRef} className={styles.stage}>
          <div className={styles.window} aria-hidden="true">
            <div className={styles.bar}>
              <span className={styles.lights}>
                <span />
                <span />
                <span />
              </span>
              <img className={styles.logo} src={butteryaiLogo} alt="" />
              <span className={styles.brand}>ButteryAI</span>
              <Icon d={CHEVRON} viewBox="0 0 12 12" className={styles.chevron} weight={1.5} />
              <span className={styles.crumbs}>
                {SCENES.map((scene, i) => (
                  <span key={scene.crumb} className={styles.crumb} data-on={on(i === active)}>
                    {scene.crumb}
                  </span>
                ))}
              </span>
            </div>
            <div className={styles.body}>
              <div className={styles.system}>
                <span className={styles.systemMark}>
                  <Mark k={0} />
                  <Mark k={1} />
                  <Mark k={2} />
                </span>
                <span className={styles.systemName}>Customer onboarding</span>
                <span className={styles.systemKind}>AI system</span>
              </div>
              <div className={styles.scenes}>
                {SCENE_VIEWS.map((Scene, i) => (
                  <div key={SCENES[i].crumb} className={styles.scene} data-on={on(i === active)}>
                    <Scene s={stages[i]} />
                  </div>
                ))}
              </div>
            </div>
          </div>
          <p className={styles.srOnly}>{ALT}</p>
        </div>

        <ol className={styles.list} onPointerLeave={() => setHovered(false)} onBlur={leaveList}>
          {FEATURES.map((f, i) => (
            <li
              key={f.tag}
              className={styles.item}
              data-active={on(i === active)}
              style={vars({ "--i": i })}
              onPointerEnter={hover(i)}
              onFocus={() => {
                setFocused(true);
                setActive(i);
              }}
            >
              <h3 className={styles.itemHead}>
                <button type="button" className={styles.pick} onClick={() => pick(i)}>
                  <span className={styles.itemMeta}>
                    <span className={styles.badge}>{i + 1}</span>
                    <span className={styles.tag}>{f.tag}</span>
                  </span>
                  <span className={styles.itemTitle}>{f.title}</span>
                </button>
              </h3>
              <p className={styles.itemText}>{f.text}</p>
              <ul className={styles.points}>
                {f.points.map(([lead, rest]) => (
                  <li key={lead}>
                    <strong>{lead}</strong> {rest}
                  </li>
                ))}
              </ul>
              <div className={styles.links}>
                {f.links.map((l) => (
                  <a key={l.label} className={styles.link} href={`#${l.to}`} onClick={jumpTo(l.to)}>
                    {l.label}
                    <Icon d={ARROW_DOWN} viewBox="0 0 12 12" weight={1.6} />
                  </a>
                ))}
              </div>
            </li>
          ))}
        </ol>
      </div>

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
