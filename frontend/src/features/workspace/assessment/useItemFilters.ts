// Checklist filters of the Gates tab live in the URL (spec 12): deep links, reloads and the back
// button work, and the same filters apply on every gate sub-tab. (?gate= is the gate sub-tab itself.)
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import type { ItemQuery } from '../api';

export interface ItemFilterValues {
  lens: string;
  source: string;
  status: string;
  owner: string;
  mine: boolean;
  excluded: boolean;
  q: string;
  item: string; // deep-linked playbook id
}

const KEYS = ['lens', 'source', 'status', 'owner', 'q', 'item'] as const;

export function useItemFilters() {
  const [params, setParams] = useSearchParams();

  const values: ItemFilterValues = useMemo(
    () => ({
      lens: params.get('lens') ?? '',
      source: params.get('source') ?? '',
      status: params.get('status') ?? '',
      owner: params.get('owner') ?? '',
      mine: params.get('mine') === '1',
      excluded: params.get('excluded') === '1',
      q: params.get('q') ?? '',
      item: params.get('item') ?? '',
    }),
    [params],
  );

  const update = useCallback(
    (
      patch: Partial<Record<keyof ItemFilterValues, string | boolean | undefined>>,
      replace = false,
    ) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(patch)) {
            if (v === true) next.set(k, '1');
            else if (v) next.set(k, String(v));
            else next.delete(k);
          }
          return next;
        },
        { replace },
      );
    },
    [setParams],
  );

  const clear = useCallback(() => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const k of [...KEYS, 'mine', 'excluded']) next.delete(k);
      return next;
    });
  }, [setParams]);

  // Every gate is fetched; the panel of the selected gate picks its rows on the client.
  // A deep link (?item=) must find its row, so it also widens the applicability filter.
  const hasItem = !!values.item;
  const query: ItemQuery = useMemo(
    () => ({
      all_gates: true,
      lens: values.lens || undefined,
      source: values.source || undefined,
      status: values.status || undefined,
      owner: values.owner || undefined,
      mine: values.mine || undefined,
      applicability: values.excluded || hasItem ? 'all' : 'applies',
      q: values.q || undefined,
    }),
    [values, hasItem],
  );

  const activeCount =
    KEYS.filter((k) => k !== 'item' && values[k]).length +
    (values.mine ? 1 : 0) +
    (values.excluded ? 1 : 0);

  return { values, query, update, clear, activeCount };
}
