import { Link, useParams } from "react-router-dom";
import { useDocumentTitle } from "@hooks";
import { NavBar } from "../NavBar";
import { HomeFooter } from "../Home/HomeFooter";
import { getGuide, guidePath, guideTitle } from "./registry";
import { renderInline } from "./inline";
import { TEAM_ACCESS_MAC_VERSION } from "./types";
import type { GuideBlock } from "./types";
import styles from "./Guides.module.scss";

const Block = ({ block }: { block: GuideBlock }) => {
  switch (block.type) {
    case "p":
      return <p>{renderInline(block.text)}</p>;
    case "steps":
      return (
        <ol className={styles.steps}>
          {block.items.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ol>
      );
    case "list":
      return (
        <ul className={styles.list}>
          {block.items.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ul>
      );
    case "table":
      return (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                {block.head.map((cell, i) => (
                  <th key={i} scope="col">
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c}>{renderInline(cell)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "callout":
      return <aside className={styles.callout}>{renderInline(block.text)}</aside>;
  }
};

const GuidePage = () => {
  const { slug } = useParams();
  const guide = getGuide(slug);
  useDocumentTitle(guide ? guideTitle(guide) : "Guide not found – ButteryAI");

  if (!guide) {
    return (
      <>
        <NavBar />
        <main className={styles.root}>
          <div className={styles.content}>
            <header className={styles.header}>
              <p className={styles.eyebrow}>Guides</p>
              <h1 className={styles.title}>We couldn’t find that guide</h1>
              <p className={styles.subtitle}>
                It may have moved. <Link to="/guides/">Browse all guides</Link>.
              </p>
            </header>
          </div>
        </main>
        <HomeFooter />
      </>
    );
  }

  const related = (guide.related ?? []).map((s) => getGuide(s)).filter((g) => g !== undefined);

  return (
    <>
      <NavBar />
      <article className={styles.root}>
        <div className={styles.content}>
          <nav className={styles.crumbs} aria-label="Breadcrumb">
            <Link to="/guides/">Guides</Link>
          </nav>
          <header className={styles.header}>
            <p className={styles.eyebrow}>{guide.eyebrow}</p>
            <h1 className={styles.title}>{guide.title}</h1>
            <p className={styles.subtitle}>{renderInline(guide.intro)}</p>
            <p className={styles.applies}>
              <strong>Applies to</strong> {guide.appliesTo}
              {guide.needsTeamAccessMac && (
                <>
                  {" "}
                  On Mac, this needs ButteryAI {TEAM_ACCESS_MAC_VERSION} or later.
                </>
              )}
            </p>
          </header>

          {guide.sections.map((section) => (
            <section key={section.heading} className={styles.section}>
              <h2>{section.heading}</h2>
              {section.blocks.map((block, i) => (
                <Block key={i} block={block} />
              ))}
            </section>
          ))}

          {related.length > 0 && (
            <section className={styles.section}>
              <h2>Related guides</h2>
              <ul className={styles.list}>
                {related.map((g) => (
                  <li key={g.slug}>
                    <Link to={guidePath(g.slug)}>{g.title}</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </article>
      <HomeFooter />
    </>
  );
};

export default GuidePage;
