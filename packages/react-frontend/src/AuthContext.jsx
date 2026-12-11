import { useEffect, useState } from "react";
import { AuthContext } from "./auth-context";
import { isSupabaseConfigured, supabase } from "./supabaseClient";
import { clearProfileCache } from "./services/profileCache";
import { clearSessionDeadline, getSessionDeadline } from "./sessionSecurity";
import { validateNewPassword } from "./passwordPolicy";
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(supabase));

  useEffect(() => {
    if (!supabase) {
      return;
    }

    let isMounted = true;
    let deadlineTimer;
    let currentUserId = null;
    let expiring = false;
    let observedAuthEvent = false;

    function expireIfNeeded() {
      if (!currentUserId || expiring) return;
      clearTimeout(deadlineTimer);
      const deadline = getSessionDeadline(window.sessionStorage, currentUserId);
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        expiring = true;
        setUser(null);
        clearProfileCache();
        // Run outside the auth event callback to avoid blocking Supabase's lock.
        setTimeout(
          () => supabase.auth.signOut({ scope: "local" }).catch(() => {}),
          0,
        );
      } else {
        deadlineTimer = setTimeout(expireIfNeeded, remaining);
      }
    }

    function applySession(session) {
      if (!isMounted) return;
      currentUserId = session?.user?.id ?? null;
      if (!currentUserId) {
        clearTimeout(deadlineTimer);
        clearSessionDeadline(window.sessionStorage);
        expiring = false;
        setUser(null);
      } else {
        expireIfNeeded();
        if (!expiring) setUser(session.user);
      }
      setLoading(false);
    }

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (!observedAuthEvent) applySession(session);
      })
      .catch(() => {
        if (isMounted) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      observedAuthEvent = true;
      if (
        event === "SIGNED_OUT" ||
        event === "SIGNED_IN" ||
        event === "USER_UPDATED"
      )
        clearProfileCache();
      applySession(session);
    });

    window.addEventListener("focus", expireIfNeeded);
    document.addEventListener("visibilitychange", expireIfNeeded);

    return () => {
      isMounted = false;
      clearTimeout(deadlineTimer);
      window.removeEventListener("focus", expireIfNeeded);
      document.removeEventListener("visibilitychange", expireIfNeeded);
      subscription.unsubscribe();
    };
  }, []);

  function requireSupabase() {
    if (!supabase) {
      throw new Error(
        "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to the repo-root .env file.",
      );
    }
  }

  async function signIn(email, password) {
    requireSupabase();

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw error;
    }
  }

  async function signInWithGoogle() {
    requireSupabase();

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/ideas`,
      },
    });

    if (error) {
      throw error;
    }

    return data;
  }

  async function signUp(email, password, username) {
    requireSupabase();
    const validationError = validateNewPassword(password);
    if (validationError) throw new Error(validationError);

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username,
        },
        emailRedirectTo: `${window.location.origin}/ideas`,
      },
    });

    if (error) {
      throw error;
    }

    return data;
  }

  async function signOut() {
    requireSupabase();

    const { error } = await supabase.auth.signOut();

    if (error) {
      throw error;
    }
  }

  async function requestPasswordReset(email) {
    requireSupabase();

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });

    if (error) {
      throw error;
    }
  }

  async function updatePassword(password) {
    requireSupabase();
    const validationError = validateNewPassword(password);
    if (validationError) throw new Error(validationError);

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      throw error;
    }
  }

  async function changeEmail(email) {
    requireSupabase();

    const { error } = await supabase.auth.updateUser({
      email: email.trim(),
    });

    if (error) {
      throw error;
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isConfigured: isSupabaseConfigured,
        signIn,
        signInWithGoogle,
        signUp,
        signOut,
        requestPasswordReset,
        updatePassword,
        changeEmail,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
