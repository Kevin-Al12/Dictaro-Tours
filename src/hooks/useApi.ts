'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/adminFetch';

/** Carga datos del panel. Con url null no pide nada. Ignora respuestas viejas si la url cambia. */
export function useApi<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!url);
  const turn = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++turn.current;
    if (!url) { setData(null); setLoading(false); return; }
    setLoading(true);
    try {
      const json = await api<T>(url);
      if (mine === turn.current) { setData(json); setError(null); }
    } catch (err) {
      if (mine === turn.current) setError(err instanceof Error ? err.message : 'Error');
    } finally {
      if (mine === turn.current) setLoading(false);
    }
  }, [url]);

  useEffect(() => { reload(); }, [reload]);
  return { data, error, loading, reload };
}

/** Espera a que se deje de escribir antes de buscar. */
export function useDebounced<T>(value: T, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
