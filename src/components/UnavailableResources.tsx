'use client';

import {createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode} from 'react';

export type UnavailableResourceCategory = 'camera' | 'pmv' | 'resource' | 'transport' | 'weather';

export interface UnavailableResource {
  id: string;
  card: ReactNode;
  reason: string;
  category: UnavailableResourceCategory;
}

interface UnavailableResourcesContextValue {
  items: UnavailableResource[];
  setItem: (id: string, item: UnavailableResource | null) => void;
}

const UnavailableResourcesContext = createContext<UnavailableResourcesContextValue | null>(null);

export function UnavailableResourcesProvider({children}: {children: ReactNode}) {
  const [itemsById, setItemsById] = useState<Map<string, UnavailableResource>>(() => new Map());
  const setItem = useCallback((id: string, item: UnavailableResource | null) => {
    setItemsById((current) => {
      const existing = current.get(id);
      if (!item && !existing) return current;
      if (
        item
        && existing?.reason === item.reason
        && existing.category === item.category
        && existing.card === item.card
      ) return current;

      const next = new Map(current);
      if (item) next.set(id, item);
      else next.delete(id);
      return next;
    });
  }, []);
  const value = useMemo(() => ({items: [...itemsById.values()], setItem}), [itemsById, setItem]);

  return (
    <UnavailableResourcesContext.Provider value={value}>
      {children}
    </UnavailableResourcesContext.Provider>
  );
}

export function useUnavailableResource(
  id: string,
  label: ReactNode,
  category: UnavailableResourceCategory,
) {
  const context = useContext(UnavailableResourcesContext);
  const setItem = context?.setItem;

  const reportUnavailable = useCallback((reason: string | null, card?: ReactNode) => {
    setItem?.(id, reason ? {id, card: card ?? label, reason, category} : null);
  }, [category, id, label, setItem]);

  useEffect(() => () => setItem?.(id, null), [id, setItem]);

  return reportUnavailable;
}

export function useUnavailableResources() {
  return useContext(UnavailableResourcesContext)?.items ?? [];
}