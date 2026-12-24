import { useCallback, useEffect, useState } from "react";
import type { CharityTracking } from "../charity/tracking.js";

// The session as the server sees it (GET /api/session). The page never decides who is signed in: it asks.
export interface SessionUser {
  id: string;
  displayName: string | null;
}

export type SessionState =
  | { status: "loading" }
  | { status: "signedOut" }
  | {
      status: "signedIn";
      user: SessionUser;
      csrfToken: string;
      /** Part of this answer, so the menu and the overview are drawn once, with or without charity. */
      charityTracking: CharityTracking;
      /** All income counts for ma'aser unless its flag is taken off. */
      incomeCounts: boolean;
    };

// This browser tab signed out on purpose: opening the application again in it shows the sign-in page instead of
// going straight to Google. Cleared by the next sign-in; holds no data.
const SIGNED_OUT_KEY = "cflow.signedOut";
function markSignedOut(signedOut: boolean): void {
  try {
    if (signedOut) window.sessionStorage.setItem(SIGNED_OUT_KEY, "1");
    else window.sessionStorage.removeItem(SIGNED_OUT_KEY);
  } catch {
    // Storage may be unavailable; a later visit then goes to Google.
  }
}
export function signedOutHere(): boolean {
  try {
    return window.sessionStorage.getItem(SIGNED_OUT_KEY) !== null;
  } catch {
    return false;
  }
}

export function useSession(enabled: boolean) {
  const [state, setState] = useState<SessionState>({ status: "loading" });
  const [visit, setVisit] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch("/api/session", { credentials: "same-origin" });
        if (!response.ok) throw new Error("not signed in");
        const body = (await response.json()) as {
          user: SessionUser;
          csrfToken: string;
          charityTracking: CharityTracking;
          incomeCounts: boolean;
        };
        if (!cancelled) {
          markSignedOut(false);
          setState({
            status: "signedIn",
            user: body.user,
            csrfToken: body.csrfToken,
            charityTracking: body.charityTracking,
            incomeCounts: body.incomeCounts,
          });
        }
      } catch {
        if (!cancelled) setState({ status: "signedOut" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, visit]);

  // "Back" can bring a whole earlier page back from the browser's memory, with its figures, after a sign-out. Such
  // a page shows nothing until the server has answered again who is signed in (NFR-PRIV-01).
  useEffect(() => {
    if (!enabled) return;
    const onShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setState({ status: "loading" });
      setVisit((count) => count + 1);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [enabled]);

  const signOut = useCallback(async () => {
    if (state.status !== "signedIn") return;
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin",
      headers: { "x-csrf-token": state.csrfToken },
    });
    markSignedOut(true);
    setState({ status: "signedOut" });
  }, [state]);

  /** The user changed the choice on this page and the server stored it. */
  const setCharityTracking = useCallback((charityTracking: CharityTracking) => {
    setState((now) => (now.status === "signedIn" ? { ...now, charityTracking } : now));
  }, []);

  return { state, signOut, setCharityTracking };
}
