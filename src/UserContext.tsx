import { createContext, type ReactNode, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { srpSignIn } from "./lib/srpSignIn";
import { GET_CURRENT_USER, LOGOUT, BUTTERY_API_URL } from "./api";

type ButteryUser = {
  id: string;
  name: string;
  email: string;
  systemAccessLevel: string;
  isOnline: boolean;
  subscription?: { planTier?: string; status?: string } | null;
  needsOnboarding?: boolean;
  profileImageURL?: string;
  hasCluster?: boolean;
  clusterID?: string;
  createdAt?: string;
  primaryOrganizationID?: string;
  orgPermissions?: string[];
  orgRole?: string;
};

type TUserContext = {
  user: ButteryUser | null;
  error: string | null;
  setError: React.Dispatch<React.SetStateAction<string | null>>;
  isLoading: boolean;
  isUserSignedIn: boolean;
  signIn: (email: string, password: string) => void;
  signInWithGoogle: () => void;
  signOut: () => void;
  refreshUser: () => Promise<void>;
};

export const UserContext = createContext<TUserContext | null>(null);

export const UserContextProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<ButteryUser | null>(null);
  const [isUserSignedIn, setIsUserSignedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const navigate = useNavigate();

  useEffect(() => {
    autoSignIn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function autoSignIn() {
    try {
      const { url, options } = GET_CURRENT_USER();
      const response = await fetch(url, options);
      if (!response.ok) throw new Error("Not authenticated");

      const userData = await response.json();
      setUser(userData);
      setIsUserSignedIn(true);
    } catch {
      setUser(null);
      setIsUserSignedIn(false);
    } finally {
      setIsLoading(false);
    }
  }

  async function signIn(email: string, password: string) {
    try {
      setError(null);
      setIsLoading(true);

      setUser(await srpSignIn<ButteryUser>(email, password));
      setIsUserSignedIn(true);
      navigate("/dashboard");
    } catch (error) {
      if (error && typeof error === "object" && "message" in error) {
        setError(error.message as string);
      }
      setIsUserSignedIn(false);
    } finally {
      setIsLoading(false);
    }
  }

  async function refreshUser() {
    const { url, options } = GET_CURRENT_USER();
    const response = await fetch(url, options).catch(() => null);
    if (response?.status === 401) {
      setUser(null);
      setIsUserSignedIn(false);
      return;
    }
    if (!response?.ok) return;
    const userData = await response.json().catch(() => null);
    if (!userData) return;
    setUser(userData);
    setIsUserSignedIn(true);
  }

  function signInWithGoogle() {
    window.location.href = BUTTERY_API_URL + "/sso/google/authorize";
  }

  async function signOut() {
    try {
      const { url, options } = LOGOUT();
      await fetch(url, options);
    } catch {
      // Continue with local cleanup even if server logout fails
    }

    setUser(null);
    setError(null);
    setIsLoading(false);
    setIsUserSignedIn(false);
    navigate("/login");
  }

  return (
    <UserContext.Provider
      value={{
        user,
        error,
        setError,
        isLoading,
        isUserSignedIn,
        signIn,
        signInWithGoogle,
        signOut,
        refreshUser,
      }}
    >
      {children}
    </UserContext.Provider>
  );
};
