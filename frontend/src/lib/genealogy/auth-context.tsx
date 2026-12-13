import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { KeycloakInitOptions } from "keycloak-js";
import getKeycloak from "../keycloak.client";

const STORAGE_KEY = "vibe-genealogy-auth";

interface Session {
  identifier: string;
  token: string;
}

interface AuthContextValue {
  ready: boolean;
  session: Session | null;
  isLoggingOut: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    // Initialize Keycloak first and treat Keycloak as the source of truth.
    // Do NOT trust localStorage token until Keycloak confirms authentication.
    const kc = getKeycloak();

    // Use current window location origin + pathname for redirect
    // This handles both dev (localhost:5173) and prod contexts
    const currentUrl = window.location.origin + window.location.pathname;

    const initOptions: KeycloakInitOptions = {
      onLoad: "check-sso",
      pkceMethod: "S256",
      // Disable silent check SSO in development to avoid CORS/CSP issues
      // In production, you may enable it with proper Keycloak configuration
      checkLoginIframe: false,
      redirectUri: currentUrl,
    };

    setReady(false);
    kc.init(initOptions)
      .then((authenticated) => {
        if (authenticated && kc.token) {
          const username = kc.tokenParsed?.preferred_username || kc.tokenParsed?.username || kc.subject;
          const next = { identifier: username as string, token: kc.token };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          setSession(next);

          // refresh loop
          const interval = setInterval(async () => {
            try {
              await kc.updateToken(30);
              if (kc.token) {
                const cur = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
                if (cur) {
                  cur.token = kc.token;
                  localStorage.setItem(STORAGE_KEY, JSON.stringify(cur));
                  setSession(cur);
                }
              }
            } catch (e) {
              // ignore
            }
          }, 20_000);
          window.addEventListener("beforeunload", () => clearInterval(interval));
        } else {
          // not authenticated -> ensure we have no stale session
          localStorage.removeItem(STORAGE_KEY);
          setSession(null);
        }
      })
      .catch((err: unknown) => {
        console.warn("Keycloak init failed", err);
        // on failure, clear session
        localStorage.removeItem(STORAGE_KEY);
        setSession(null);
      })
      .finally(() => setReady(true));
  }, []);

  const login = useCallback(async () => {
    const kc = getKeycloak();
    await kc.login();
  }, []);

  const logout = useCallback(async () => {
    setIsLoggingOut(true);
    const kc = getKeycloak();

    // Clear local session state immediately so UI updates without waiting for Keycloak redirect
    try {
      localStorage.removeItem(STORAGE_KEY);
      setSession(null);
    } catch (e) {
      console.warn("Failed to clear local session:", e);
    }

    // ensure ready is true
    setReady(true);

    // Trigger Keycloak logout
    try {
      // Use BASE_URL from Vite config to handle both dev (/) and prod (/vibe-genealogy/)
      const basePath = import.meta.env.BASE_URL || "/";
      const redirect = window.location.origin + basePath;

      // Call Keycloak logout
      await kc.logout({ redirectUri: redirect });

      // Keycloak should redirect automatically, but we add a fallback
      // to avoid being stuck if the Keycloak redirection fails
      setTimeout(() => {
        window.location.href = redirect;
      }, 1000);
    } catch (e) {
      console.warn("Keycloak logout error:", e);
      // Even on Keycloak error, redirect to home
      const basePath = import.meta.env.BASE_URL || "/";
      setTimeout(() => {
        window.location.href = window.location.origin + basePath;
      }, 500);
    }
  }, []);

  return <AuthContext.Provider value={{ ready, session, isLoggingOut, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
