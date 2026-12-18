import { useCallback, useEffect, useState } from "react";

// The session as the server sees it (GET /api/session). The page never decides who is signed in: it asks.
export interface SessionUser {
  id: string;
  displayName: string | null;
}

export type SessionState =
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "signedIn"; user: SessionUser; csrfToken: string };

export function useSession(enabled: boolean) {
  const [state, setState] = useState<SessionState>({ status: "loading" });

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch("/api/session", { credentials: "same-origin" });
        if (!response.ok) throw new Error("not signed in");
        const body = (await response.json()) as { user: SessionUser; csrfToken: string };
        if (!cancelled)
          setState({ status: "signedIn", user: body.user, csrfToken: body.csrfToken });
      } catch {
        if (!cancelled) setState({ status: "signedOut" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  const signOut = useCallback(async () => {
    if (state.status !== "signedIn") return;
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin",
      headers: { "x-csrf-token": state.csrfToken },
    });
    setState({ status: "signedOut" });
  }, [state]);

  return { state, signOut };
}
