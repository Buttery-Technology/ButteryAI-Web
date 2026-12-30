import { ReactNode, useLayoutEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";

import { UserContextProvider } from "./UserContext";
import { Home } from "./app/Home";
import { Login } from "./app/Login";
import { Pricing } from "./app/Pricing";
import { Download } from "./app/Download";
import { About } from "./app/About";
import { ProtectedRoute } from "./app/Helper/ProtectedRoute";
import { Dashboard } from "./app/Dashboard";
import { Node } from "./app/Node";
import { Setup } from "./app/Setup";
import { Workflow } from "./app/Workflow";
import { EvaluationMetrics } from "./app/EvaluationMetrics";
import { GuidePage, Guides } from "./app/Guides";

import "./App.scss";

const Wrapper = ({ children }: { children: ReactNode }) => {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return children;
};

const App = () => {
  return (
    <BrowserRouter>
      <UserContextProvider>
        <Wrapper>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/pricing" element={<Pricing />} />
            <Route path="/download" element={<Download />} />
            <Route path="/about" element={<About />} />
            <Route path="/waiting-list" element={<Navigate to="/login?error=signups_closed" replace />} />
            <Route path="/login" element={<Login mode="login" />} />
            <Route path="/signup" element={<Login mode="signup" />} />
            <Route
              path="/setup/*"
              element={
                <ProtectedRoute>
                  <Setup />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/*"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/node/*"
              element={
                <ProtectedRoute>
                  <Node />
                </ProtectedRoute>
              }
            />
            <Route
              path="/workflow/:workflowID/*"
              element={
                <ProtectedRoute>
                  <Workflow />
                </ProtectedRoute>
              }
            />
            <Route path="/evaluation-metrics" element={<EvaluationMetrics />} />
            <Route path="/guides" element={<Guides />} />
            <Route path="/guides/:slug" element={<GuidePage />} />
            <Route path="*" element={<p>404</p>} />
          </Routes>
        </Wrapper>
      </UserContextProvider>
    </BrowserRouter>
  );
};

export default App;
