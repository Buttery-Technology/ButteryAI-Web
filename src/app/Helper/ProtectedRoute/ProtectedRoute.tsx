import { type ReactNode, useEffect } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useUserContext } from "@hooks";
import { extraNextOrigins } from "../../../lib/nextOrigins";
import { pendingHop, takeNext } from "../../../lib/signInHandoff";
import { Loading } from "../Loading";
import TermsRetry from "./TermsRetry";

const ProtectedRoute = ({ children }: { children: ReactNode }) => {
  const { user, isUserSignedIn, isLoading, retryTerms, signOut } = useUserContext();
  const { pathname } = useLocation();

  const hop = !isLoading && isUserSignedIn ? pendingHop(window.sessionStorage, extraNextOrigins) : null;
  const leaving = hop !== null && !hop.blocked;

  useEffect(() => {
    if (!leaving) return;
    const target = takeNext(window.sessionStorage, extraNextOrigins);
    if (target) window.location.replace(target);
  }, [leaving]);

  if (isLoading || leaving) {
    return <Loading />;
  }

  if (hop?.blocked) {
    return <TermsRetry onRetry={retryTerms} onSignOut={signOut} />;
  }

  if (!isUserSignedIn) {
    return <Navigate to="/login" />;
  }

  if (user?.needsOnboarding && !pathname.startsWith("/setup")) {
    return <Navigate to="/setup" />;
  }

  return children;
};

export default ProtectedRoute;
