import { useCallback, useEffect, useRef, useState } from "react";
import { api, formatApiError } from "../lib/api";

interface ApiState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

export function useApi<T>(path: string | null, deps: unknown[] = []) {
  const [state, setState] = useState<ApiState<T>>({
    data: null,
    loading: Boolean(path),
    error: null,
  });
  const [tick, setTick] = useState(0);
  const mounted = useRef(true);
  const depsKey = JSON.stringify(deps);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!path) {
      setState({ data: null, loading: false, error: null });
      return;
    }
    let cancelled = false;
    setState((current) => ({ ...current, loading: true, error: null }));
    api<T>(path)
      .then((data) => {
        if (!cancelled && mounted.current) setState({ data, loading: false, error: null });
      })
      .catch((error) => {
        if (!cancelled && mounted.current) {
          setState({ data: null, loading: false, error: formatApiError(error) });
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, tick, depsKey]);

  const refetch = useCallback(() => setTick((value) => value + 1), []);
  return { ...state, refetch };
}
