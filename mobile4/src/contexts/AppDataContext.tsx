import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { PropsWithChildren } from 'react';

import { domainApi } from '@/services/domain';
import type { Client, Product, ShelfLocation, Uom, Warehouse } from '@/types/domain';

interface AppDataContextValue {
  products: Product[];
  uoms: Uom[];
  shelfLocations: ShelfLocation[];
  warehouses: Warehouse[];
  clients: Client[];
  warehouseByShelfLocation: Record<string | number, string | number>;
  isLoading: boolean;
  refresh: () => Promise<void>;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function AppDataProvider({ children }: PropsWithChildren) {
  const [products, setProducts] = useState<Product[]>([]);
  const [uoms, setUoms] = useState<Uom[]>([]);
  const [shelfLocations, setShelfLocations] = useState<ShelfLocation[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    const [p, u, s, w, c, b] = await Promise.allSettled([
      domainApi.products(),
      domainApi.uoms(),
      domainApi.shelfLocations(),
      domainApi.warehouses(),
      domainApi.clients(),
      domainApi.bagQuantities(),
    ]);
    if (p.status === 'fulfilled') setProducts(p.value);
    // A product's bag_quantity_id may reference either the uoms master or the
    // bag_quantities master. Backend lookups resolve uoms first, then fall back
    // to bag_quantities, so only add bag quantities whose id is not a uom.
    if (u.status === 'fulfilled' || b.status === 'fulfilled') {
      const uomItems = u.status === 'fulfilled' ? u.value : [];
      const uomIds = new Set(uomItems.map((item) => String(item.id)));
      setUoms([
        ...uomItems,
        ...(b.status === 'fulfilled'
          ? b.value.filter((item) => !uomIds.has(String(item.id)))
          : []),
      ]);
    }
    if (s.status === 'fulfilled') setShelfLocations(s.value);
    if (w.status === 'fulfilled') setWarehouses(w.value);
    if (c.status === 'fulfilled') setClients(c.value);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const warehouseByShelfLocation = useMemo(() => {
    const map: Record<string | number, string | number> = {};
    for (const warehouse of warehouses) {
      for (const rack of warehouse.racks ?? []) {
        for (const cell of rack.cells ?? []) {
          if (cell.shelf_location_id === undefined || cell.shelf_location_id === null) continue;
          map[String(cell.shelf_location_id)] = warehouse.id;
        }
      }
    }
    return map;
  }, [warehouses]);

  const value = useMemo(
    () => ({ products, uoms, shelfLocations, warehouses, clients, warehouseByShelfLocation, isLoading, refresh }),
    [products, uoms, shelfLocations, warehouses, clients, warehouseByShelfLocation, isLoading, refresh],
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppDataContextValue {
  const value = useContext(AppDataContext);
  if (!value) throw new Error('useAppData must be used inside <AppDataProvider>.');
  return value;
}
