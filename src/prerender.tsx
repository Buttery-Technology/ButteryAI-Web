import { renderToStaticMarkup } from "react-dom/server";
import { Route, Routes, StaticRouter } from "react-router-dom";
import { About } from "./app/About";
import { Download } from "./app/Download";
import { EvaluationMetrics } from "./app/EvaluationMetrics";
import { GUIDES, GuidePage, Guides, guidePath, guideTitle } from "./app/Guides";
import { Pricing } from "./app/Pricing";
import { WaitingList } from "./app/WaitingList";

const PAGES = {
  "/download": Download,
  "/pricing": Pricing,
  "/waiting-list": WaitingList,
  "/about": About,
  "/evaluation-metrics": EvaluationMetrics,
};

export const guidePages = [
  {
    path: "/guides/",
    file: "guides/index.html",
    title: "Guides – ButteryAI",
    ogTitle: "ButteryAI guides",
    description:
      "Step-by-step guides for working with your team, your knowledge and your AI specialists in ButteryAI.",
  },
  ...GUIDES.map((guide) => ({
    path: guidePath(guide.slug),
    file: `guides/${guide.slug}/index.html`,
    title: guideTitle(guide),
    ogTitle: guide.title,
    description: guide.description,
  })),
];

export const render = (path: string) => {
  if (path.startsWith("/guides")) {
    if (!guidePages.some((page) => page.path === path)) {
      throw new Error(`prerender: no page for ${path}`);
    }
    return renderToStaticMarkup(
      <StaticRouter location={path}>
        <Routes>
          <Route path="/guides" element={<Guides />} />
          <Route path="/guides/:slug" element={<GuidePage />} />
        </Routes>
      </StaticRouter>,
    );
  }
  const Page = PAGES[path as keyof typeof PAGES];
  if (!Page) {
    throw new Error(`prerender: no page for ${path}`);
  }
  return renderToStaticMarkup(
    <StaticRouter location={path}>
      <Page />
    </StaticRouter>,
  );
};
