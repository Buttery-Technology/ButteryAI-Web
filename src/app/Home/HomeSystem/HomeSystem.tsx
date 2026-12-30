import { type CSSProperties } from "react";
import { useInView } from "../shared";
import styles from "./HomeSystem.module.scss";

const COLUMNS = ["A model alone", "Do it yourself", "ButteryAI"] as const;

const ROWS = [
  {
    label: "Knows your work",
    cells: [
      "You explain your work each time",
      "Reads the documents you wired in",
      "Uses your knowledge; your corrections shape later answers",
    ],
  },
  {
    label: "Does the work",
    cells: ["Replies. You do the rest.", "A few tools, wired up by hand", "Uses your tools and hands work along"],
  },
  {
    label: "Follows your rules",
    cells: ["You type them in and hope", "In a prompt the model can skip", "Policies and approvals the system enforces"],
  },
  {
    label: "Picks the model",
    cells: ["Just that one model", "One model wired in for every job", "Pick per job. Change models anytime."],
  },
  {
    label: "The next job",
    cells: ["Starts from a blank chat", "Start over, then keep it running", "Build on what your team already shares"],
  },
] as const;

const HomeSystem = () => {
  const [ref, inView] = useInView<HTMLDivElement>();

  return (
    <section className={styles.root} data-section="system" id="system">
      <header className={styles.header}>
        <span className={styles.eyebrow}>Why a system</span>
        <h2 className={styles.title}>
          A model answers. <span>Getting work done takes more.</span>
        </h2>
        <p className={styles.subtitle}>
          Build a system around the model: your knowledge, tools, rules and approvals, with a record of each answer.
          Your specialists do the work, as far on their own as you allow.
        </p>
      </header>

      <div ref={ref} className={styles.compare} data-in={inView ? "1" : "0"}>
        <table className={styles.table} role="table">
          <thead role="rowgroup">
            <tr role="row">
              <td className={styles.corner} role="cell" />
              {COLUMNS.map((col, c) => (
                <th key={col} scope="col" role="columnheader" className={styles.colHead} data-col={c}>
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {ROWS.map((row, i) => (
              <tr key={row.label} role="row" className={styles.row} style={{ "--i": i } as CSSProperties}>
                <th scope="row" role="rowheader" className={styles.rowHead}>
                  {row.label}
                </th>
                {row.cells.map((text, c) => (
                  <td key={c} role="cell" className={styles.cell} data-col={c} data-label={COLUMNS[c]}>
                    <div className={styles.cellInner}>
                      <span className={styles.marker} aria-hidden="true">
                        {c === 2 ? (
                          <svg className={styles.check} viewBox="0 0 20 20">
                            <circle cx="10" cy="10" r="10" />
                            <path d="M6 10.2l2.6 2.6L14 7.4" />
                          </svg>
                        ) : (
                          <span className={styles.dash} />
                        )}
                      </span>
                      <span>{text}</span>
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        <p className={styles.closer}>
          Wiring a model to your documents gets you a demo.{" "}
          <span>Approvals it can’t skip let you hand over real work.</span>
        </p>
      </div>
    </section>
  );
};

export default HomeSystem;
