import { useCallback, useEffect, useRef, useState } from 'react';
import { errMsg } from '@/lib/api';

export interface LoadState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  reload: () => Promise<void>;
}

/** يجلب بيانات ويعيد الجلب كل intervalMs (اختياري). */
export function useLoad<T>(
  fn: () => Promise<T>,
  deps: readonly unknown[],
  intervalMs = 0,
): LoadState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const reload = useCallback(async () => {
    try {
      setData(await fnRef.current());
      setError(null);
    } catch (e) {
      setError(errMsg(e));
    }
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void reload().finally(() => {
      if (active) setLoading(false);
    });
    const id = intervalMs > 0 ? window.setInterval(() => void reload(), intervalMs) : 0;
    return () => {
      active = false;
      if (id) window.clearInterval(id);
    };
  }, [reload, intervalMs, ...deps]);

  return { data, error, loading, reload };
}

/** ينفّذ إجراء (زر) مع حالة انشغال ورسالة خطأ. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async (fn: () => Promise<void>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      return true;
    } catch (e) {
      setError(errMsg(e));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, run, setError };
}
