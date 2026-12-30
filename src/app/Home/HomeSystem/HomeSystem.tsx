import { type CSSProperties } from "react";
import { useInView } from "../shared";
import styles from "./HomeSystem.module.scss";

const COLUMNS = ["AI chat", "ButteryAI"] as const;

const ROWS = [
  { label: "How work gets done", cells: ["Built around a chat you steer", "Works through a job, step by step"] },
  { label: "Follows your rules", cells: ["Your rules go in as instructions", "Checks you add review its answers. Steps can wait for your OK."] },
] as const;

const HomeSystem = () => {
  const [ref, inView] = useInView<HTMLDivElement>();

  return (
    <section className={styles.root} data-section="system" id="system">
      <header className={styles.header}>
        <span className={styles.eyebrow}>Why a system</span>
        <h2 className={styles.title}>
          AI chat gives answers. <span>An AI system does the work.</span>
        </h2>
        <p className={styles.subtitle}>
          Same AI models. A different way to work.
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
                        {c === 1 ? (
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
      </div>
    </section>
  );
};

export default HomeSystem;
