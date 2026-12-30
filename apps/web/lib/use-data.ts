'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiError, t } from '@tickwise/core';
import { useSource } from '@/components/providers';
import type { Source } from './source';

type State<T> = { key: string; data?: T; error?: Error };

/** Loads data when `key` changes. Keeps the old data on screen while reloading. */
export function useData<T>(key: string, load: (source: Source) => Promise<T>) {
  const { source } = useSource();
  const [state, setState] = useState<State<T>>({ key: '' });
  const [version, setVersion] = useState(0);
  const token = `${key}#${version}`;

  useEffect(() => {
    let current = true;
    load(source).then(
      (data) => current && setState({ key: token, data }),
      (cause: unknown) => {
        if (!current) return;
        if (cause instanceof ApiError && cause.status === 401) window.location.assign(`/connexion?retour=${encodeURIComponent(window.location.pathname + window.location.search)}`);
        setState({ key: token, error: cause instanceof Error ? cause : new Error(t('Erreur inconnue.')) });
      },
    );
    return () => { current = false; };
    // `load` is created again on every render: `token` carries everything it depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, token]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  return { data: state.data, error: state.error, isLoading: state.key !== token, reload };
}
