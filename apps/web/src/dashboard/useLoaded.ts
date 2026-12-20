import { useEffect, useRef, useState } from "react";

// Loads one widget's data. Only the answer to the latest request is shown (a slow earlier answer can never
// replace a newer one), the previous data stays visible while a new request runs (`loading`), and a failure
// belongs to this widget alone (UX dashboard section 3: partial state).
export interface Loaded<T> {
  data: T | null;
  loading: boolean;
  failed: boolean;
  retry: () => void;
}

export function useLoaded<T>(load: (signal: AbortSignal) => Promise<T>, key: string): Loaded<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(0);
  const loader = useRef(load);
  loader.current = load;

  useEffect(() => {
    const ticket = ++latest.current;
    const controller = new AbortController();
    setLoading(true);
    setFailed(false);
    loader
      .current(controller.signal)
      .then((value) => {
        if (ticket !== latest.current) return;
        setData(value);
        setLoading(false);
      })
      .catch(() => {
        if (ticket !== latest.current || controller.signal.aborted) return;
        setFailed(true);
        setLoading(false);
      });
    return () => controller.abort();
  }, [key, attempt]);

  return { data, loading, failed, retry: () => setAttempt((n) => n + 1) };
}
