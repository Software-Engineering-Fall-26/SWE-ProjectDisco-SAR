import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AuthProvider } from "./AuthContext";
import { useAuth } from "./useAuth";
import { supabase } from "./supabaseClient";
import { SESSION_LIFETIME_MS } from "./sessionSecurity";

vi.mock("./supabaseClient", () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: { getSession: vi.fn(), onAuthStateChange: vi.fn(), signOut: vi.fn() },
  },
}));
vi.mock("./services/profileCache", () => ({ clearProfileCache: vi.fn() }));
function Status() {
  const { user, loading } = useAuth();
  return <span>{loading ? "loading" : user ? "signed in" : "signed out"}</span>;
}
beforeEach(() => {
  sessionStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  supabase.auth.getSession.mockResolvedValue({
    data: { session: { user: { id: "u" } } },
  });
  supabase.auth.onAuthStateChange.mockReturnValue({
    data: { subscription: { unsubscribe: vi.fn() } },
  });
  supabase.auth.signOut.mockResolvedValue({ error: null });
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

it("signs the current tab out after an hour", async () => {
  await act(async () => {
    render(
      <AuthProvider>
        <Status />
      </AuthProvider>,
    );
  });
  expect(screen.getByText("signed in")).toBeInTheDocument();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SESSION_LIFETIME_MS + 1);
  });
  expect(screen.getByText("signed out")).toBeInTheDocument();
  expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
});

it("does not reset the one-hour deadline when the app remounts", async () => {
  let view;
  await act(async () => {
    view = render(
      <AuthProvider>
        <Status />
      </AuthProvider>,
    );
  });
  view.unmount();
  vi.setSystemTime(new Date("2026-01-01T01:00:01Z"));
  await act(async () => {
    render(
      <AuthProvider>
        <Status />
      </AuthProvider>,
    );
  });
  expect(screen.getByText("signed out")).toBeInTheDocument();
});
