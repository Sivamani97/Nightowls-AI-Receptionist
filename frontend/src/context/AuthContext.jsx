import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { apiFetch } from "../lib/api";
import { envConfigError, supabase } from "../lib/supabaseClient";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  const inflightRef = useRef({ token: null, promise: null });
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const verifyAdminSession = useCallback(async (nextSession) => {
    if (!nextSession?.access_token) {
      if (mountedRef.current) {
        setSession(null);
        setUser(null);
        setIsAdmin(false);
        setLoading(false);
      }
      return { ok: false };
    }

    const token = nextSession.access_token;
    if (inflightRef.current.token === token && inflightRef.current.promise) {
      return inflightRef.current.promise;
    }

    const runVerification = (async () => {
      try {
        const data = await apiFetch("/api/auth/me", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (data?.role === "admin" && data?.user) {
          if (mountedRef.current) {
            setSession(nextSession);
            setUser(data.user);
            setIsAdmin(true);
            setAuthError(null);
            setLoading(false);
          }
          return { ok: true };
        }

        await supabase.auth.signOut();
        const message = "This account is not authorised.";
        if (mountedRef.current) {
          setSession(null);
          setUser(null);
          setIsAdmin(false);
          setAuthError(message);
          setLoading(false);
        }
        return { ok: false, message };
      } catch (err) {
        if (err.status === 403) {
          await supabase.auth.signOut();
          const message = "This account is not authorised.";
          if (mountedRef.current) {
            setSession(null);
            setUser(null);
            setIsAdmin(false);
            setAuthError(message);
            setLoading(false);
          }
          return { ok: false, message };
        }

        if (err.status === 401) {
          if (mountedRef.current) {
            setSession(null);
            setUser(null);
            setIsAdmin(false);
            setLoading(false);
          }
          return { ok: false, message: err.message };
        }

        if (mountedRef.current) {
          setSession(null);
          setUser(null);
          setIsAdmin(false);
          setAuthError(
            err.message || "Unable to verify administrator session."
          );
          setLoading(false);
        }
        return { ok: false, message: err.message };
      } finally {
        if (inflightRef.current.token === token) {
          inflightRef.current = { token: null, promise: null };
        }
      }
    })();

    inflightRef.current = { token, promise: runVerification };
    return runVerification;
  }, []);

  useEffect(() => {
    if (envConfigError || !supabase) {
      setLoading(false);
      return undefined;
    }

    let active = true;

    supabase.auth.getSession().then(({ data: { session: initialSession } }) => {
      if (!active) return;
      if (initialSession) {
        verifyAdminSession(initialSession);
      } else {
        setLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;

      if (event === "SIGNED_OUT" || !nextSession) {
        setSession(null);
        setUser(null);
        setIsAdmin(false);
        setLoading(false);
        return;
      }

      if (
        event === "SIGNED_IN" ||
        event === "TOKEN_REFRESHED" ||
        event === "USER_UPDATED"
      ) {
        verifyAdminSession(nextSession);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [verifyAdminSession]);

  const signIn = useCallback(
    async (email, password) => {
      if (!supabase) {
        throw new Error(envConfigError || "Supabase client is not configured.");
      }

      setAuthError(null);

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        throw new Error(error.message || "Invalid email or password.");
      }

      const result = await verifyAdminSession(data.session);
      if (!result.ok) {
        throw new Error(result.message || "This account is not authorised.");
      }

      return data;
    },
    [verifyAdminSession]
  );

  const signOut = useCallback(async () => {
    if (!supabase) return;
    setAuthError(null);
    await supabase.auth.signOut();
    if (mountedRef.current) {
      setSession(null);
      setUser(null);
      setIsAdmin(false);
    }
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const value = useMemo(
    () => ({
      session,
      user,
      isAdmin,
      loading,
      authError,
      clearAuthError,
      signIn,
      signOut,
    }),
    [session, user, isAdmin, loading, authError, clearAuthError, signIn, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return ctx;
}
