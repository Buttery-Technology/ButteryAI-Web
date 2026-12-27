import { useEffect, useState, type CSSProperties, type FocusEvent, type MouseEvent, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import butteryaiLogo from "@assets/logos/ButteryAI-Logo.svg";
import { HEX_PATH, HEX_VIEWBOX, prefersReducedMotion, scrollToEnterprise, useInView } from "../shared";
import styles from "./HomeFeatures.module.scss";

const FEATURES = [
  {
    tag: "Build",
    title: "Build the whole system.",
    text: "Build a whole AI system, not a one-off bot: AI specialists that work together to finish a task.",
    points: [
      ["Built from your parts.", "Your rules, knowledge, tools and approvals go into one system you can see."],
      [
        "Hand work along.",
        "Connect one specialist to another and it can hand its answer along. You choose whether each hand-off runs on its own or waits for your approval.",
      ],
      ["Easy to start.", "Describe the job and add what it needs to know, and ButteryAI runs the infrastructure."],
    ],
    links: [{ to: "engines", label: "What ButteryAI handles" }],
  },
  {
    tag: "Control",
    title: "Scale up. Stay in charge.",
    text: "Set every part, run local or cloud models and add capacity as work grows, without the big bill.",
    points: [
      [
        "Control every layer.",
        "Set the rules, knowledge, tools, how much it does on its own and the model for each job.",
      ],
      [
        "Local or cloud, on demand.",
        "Run models on your own hardware or in the cloud, add capacity as the work grows and change models anytime.",
      ],
      [
        "Costs you steer.",
        "Local models and your own keys never use credits. Credits cover the models Buttery runs for you, and a top-up pack adds more when you need it.",
      ],
    ],
    links: [
      { to: "assurance", label: "Control and trust" },
      { to: "how", label: "How it works" },
    ],
  },
  {
    tag: "Transparency",
    title: "See every step.",
    text: "See what your AI is doing and why, so you can stand behind every answer.",
    points: [
      ["Follow the work.", "Trace a task from request to answer, one hand-off at a time."],
      [
        "Know why.",
        "See who took each step, why it went there and how it scored. Select a phrase in your request to follow its path through the steps and the answer.",
      ],
      [
        "Checks you set.",
        "Add output checks to a specialist and choose to be told about a weak answer or let it revise itself, up to three times. Each revision stays in the record.",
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
        "Give each teammate a role, then grant access to a single specialist, knowledge set, skill or workflow. Enterprise adds custom roles.",
      ],
      [
        "A record of changes.",
        "Owners and admins can open the organization's audit history and export it, so nobody has to guess who changed what.",
      ],
    ],
    links: [{ to: "how", label: "How it works" }],
  },
] as const;

const ALT =
  "Example: a ButteryAI window for a new-customer onboarding system. Intake, Setup and Review pass a new account along until the task is done. A model switches between local and cloud, a capacity bar grows as new accounts queue up and eases back as they clear, and a note shows that local work adds no usage charge. A step trail lists who took each step, why it went there and how it scored. Three teammates share the same system, and a rule one of them adds shows up for all, with a list of who can use it.";

const SCENES = [
  { crumb: "System", steps: [600, 1000, 1000, 1000], hold: 2400 },
  { crumb: "Run", steps: [800, 1100, 1800], hold: 2200 },
  { crumb: "Record", steps: [500, 900, 900, 900], hold: 2600 },
  { crumb: "Team", steps: [600, 800, 1000], hold: 2600 },
];
const FINAL = SCENES.map((s) => s.steps.length);
const RESET_AFTER = 600;

const TEAM = [
  {
    name: "Intake",
    role: "Takes the request",
    color: "#288ED2",
    glyph: ["M7.5 12.6h2.4l.9 1.4h2.4l.9-1.4h2.4", "M8.8 8h6.4l1.3 4.6v3.4h-9v-3.4z"],
  },
  {
    name: "Setup",
    role: "Does the work",
    color: "#755CBA",
    glyph: ["M7.6 9.6h5.2M15.6 9.6h.8", "M14.2 8.2v2.8", "M7.6 14.4h1.2M11.6 14.4h4.8", "M10.2 13v2.8"],
  },
  {
    name: "Review",
    role: "Checks it",
    color: "#0F9B81",
    glyph: ["M7.8 12.3l2.7 2.7 5.7-6"],
  },
] as const;

const PARTS = ["Rules", "Knowledge", "Tools", "Approvals"];

const TRAIL = [
  { did: "Took the request", why: "Chosen because new accounts start here" },
  { did: "Set up the account", retry: "Retried once", why: "The first pass missed the billing contact" },
  { did: "Checked the setup", why: "Chosen because its setup checks score best" },
];

const PEOPLE = [
  { initial: "M", tone: "blue" },
  { initial: "D", tone: "violet" },
  { initial: "A", tone: "green" },
] as const;

const ACCESS = ["Account managers", "Customer success", "Billing team"];

const on = (v: boolean) => (v ? "1" : "0");
const vars = (v: Record<string, number>) => v as CSSProperties;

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
const SHIELD = ["M10 2.4l6 2.3v4.7c0 3.9-2.6 6.7-6 8.2-3.4-1.5-6-4.3-6-8.2V4.7z", "M7.4 10l1.8 1.8 3.4-3.6"];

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

const Avatar = ({ k, small, live }: { k: number; small?: boolean; live?: boolean }) => (
  <span
    className={`${styles.avatar} ${small ? styles.avatarSmall : ""}`}
    data-tone={PEOPLE[k].tone}
    data-on={live === undefined ? undefined : on(live)}
    style={vars({ "--k": k })}
  >
    {PEOPLE[k].initial}
  </span>
);

const SystemScene = ({ s }: { s: number }) => (
  <>
    <div className={styles.task}>
      <span className={styles.label}>Task</span>
      <span className={styles.taskText}>Onboard a new customer</span>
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
    <div className={styles.tiles} style={vars({ "--at": Math.max(0, Math.min(s, 3) - 1) })}>
      <span className={styles.highlight} data-on={on(s >= 1 && s <= 3)} />
      {TEAM.map((t, k) => (
        <div key={t.name} className={styles.tile} data-state={s > k + 1 ? "done" : s === k + 1 ? "active" : "idle"}>
          <Mark k={k} className={styles.tileMark} />
          <span className={styles.tileName}>{t.name}</span>
          <span className={styles.tileRole}>{t.role}</span>
          <Icon d={CHECK} viewBox="0 0 12 12" className={styles.tileCheck} weight={1.8} />
        </div>
      ))}
    </div>
    <div className={styles.parts}>
      <span className={styles.label}>Built from</span>
      {PARTS.map((p) => (
        <span key={p} className={styles.part}>
          {p}
        </span>
      ))}
    </div>
  </>
);

const RunScene = ({ s }: { s: number }) => (
  <>
    <span className={styles.label}>Model for each job</span>
    <div className={styles.models}>
      {TEAM.map((t, k) => {
        const cloud = k === 1 && s >= 1;
        return (
          <div key={t.name} className={styles.modelRow}>
            <Mark k={k} className={styles.rowMark} />
            <span className={styles.modelName}>{t.name}</span>
            <span className={styles.switch} data-cloud={on(cloud)}>
              <span className={styles.thumb} />
              <span className={styles.switchLocal}>Local</span>
              <span className={styles.switchCloud}>Cloud</span>
            </span>
            <span className={styles.free} data-on={on(!cloud)}>
              No usage charge
            </span>
          </div>
        );
      })}
    </div>
    <div className={styles.capacity}>
      <div className={styles.capacityHead}>
        <span className={styles.label}>Capacity</span>
        <span className={styles.queue}>
          {Array.from({ length: 6 }, (_, k) => (
            <i key={k} data-on={on(s === 2)} style={vars({ "--k": k })} />
          ))}
        </span>
      </div>
      <span className={styles.track}>
        <span className={styles.fill} data-high={on(s === 2)} />
      </span>
      <span className={styles.capacityNote}>Grows as work queues up, then eases back</span>
    </div>
  </>
);

const RecordScene = ({ s }: { s: number }) => (
  <>
    <div className={styles.request}>
      <span className={styles.label}>
        Asked by <span className={styles.labelMeta}>Account manager</span>
      </span>
      <span className={styles.requestText}>Onboard a new customer</span>
    </div>
    <dl className={styles.trail}>
      {TRAIL.map((row, k) => (
        <div key={row.did} className={styles.trailRow} data-state={s > k + 1 ? "done" : s === k + 1 ? "active" : "idle"}>
          <dt className={styles.trailWho}>
            <Mark k={k} className={styles.rowMark} />
            {TEAM[k].name}
          </dt>
          <dd className={styles.trailWhat}>
            <span className={styles.strong}>{row.did}</span>
            {"retry" in row && (
              <span className={styles.chip} data-tone="neutral" data-on="1">
                {row.retry}
              </span>
            )}
            <span className={styles.note}>{row.why}</span>
          </dd>
        </div>
      ))}
      <div className={styles.trailRow} data-state={s >= 4 ? "done" : "idle"}>
        <dt className={styles.trailWho}>Score</dt>
        <dd className={styles.trailWhat}>
          <span className={styles.meter} data-on={on(s >= 4)}>
            <span />
          </span>
          <span className={styles.chip} data-tone="green" data-on={on(s >= 4)}>
            Strong
          </span>
        </dd>
      </div>
    </dl>
  </>
);

const TeamScene = ({ s }: { s: number }) => (
  <>
    <div className={styles.builders}>
      <span className={styles.label}>Built by</span>
      <span className={styles.people}>
        {PEOPLE.map((p, k) => (
          <Avatar key={p.initial} k={k} />
        ))}
      </span>
    </div>
    <div className={styles.teamGrid}>
      <div>
        <span className={styles.label}>Rules</span>
        <div className={styles.rules}>
          <div className={styles.ruleRow}>
            <Icon d={SHIELD} viewBox="0 0 20 20" className={styles.ruleIcon} />
            <span className={styles.ruleText}>Use the onboarding checklist</span>
            <span className={styles.seen}>
              {PEOPLE.map((p, k) => (
                <Avatar key={p.initial} k={k} small />
              ))}
            </span>
          </div>
          <div className={styles.ruleRow} data-new="1" data-on={on(s >= 1)}>
            <Icon d={SHIELD} viewBox="0 0 20 20" className={styles.ruleIcon} />
            <span className={styles.ruleText}>
              Confirm the billing contact
              <span className={styles.ruleMeta}>Added by M</span>
            </span>
            <span className={styles.seen}>
              {PEOPLE.map((p, k) => (
                <Avatar key={p.initial} k={k} small live={k === 0 ? s >= 1 : s >= 2} />
              ))}
            </span>
          </div>
        </div>
      </div>
      <div>
        <span className={styles.label}>Who can use it</span>
        <div className={styles.access}>
          {ACCESS.map((a, k) => (
            <div key={a} className={styles.accessRow}>
              <span className={styles.accessName}>{a}</span>
              <span className={styles.chip} data-tone="green" data-on={on(s >= 3)} style={vars({ "--k": k })}>
                Can use
              </span>
            </div>
          ))}
        </div>
      </div>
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
          Most AI tools make you choose: easy to build, or something you can control and trust. ButteryAI gives you
          both, so your team builds whole AI systems and keeps a hand on every part.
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
