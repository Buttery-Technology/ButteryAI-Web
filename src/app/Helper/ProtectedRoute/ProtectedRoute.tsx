import { type ReactNode, useEffect } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useUserContext } from "@hooks";
import { extraNextOrigins } from "../../../lib/nextOrigins";
import { peekNext, takeNext } from "../../../lib/signInHandoff";
import { Loading } from "../Loading";

const ProtectedRoute = ({ children }: { children: ReactNode }) => {
  const { user, isUserSignedIn, isLoading } = useUserContext();
  const { pathname } = useLocation();

  const hasNext = !isLoading && isUserSignedIn && peekNext(window.sessionStorage, extraNextOrigins) !== null;

  useEffect(() => {
    if (!hasNext) return;
    const target = takeNext(window.sessionStorage, extraNextOrigins);
    if (target) window.location.replace(target);
  }, [hasNext]);

  if (isLoading || hasNext) {
    return <Loading />;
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
