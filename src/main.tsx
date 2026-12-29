import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { restoreRedirect } from "./lib/pagesRedirect";

restoreRedirect(window.sessionStorage, window.history);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
