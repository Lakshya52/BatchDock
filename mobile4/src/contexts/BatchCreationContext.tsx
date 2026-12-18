import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { PropsWithChildren } from 'react';

import { useAppData } from '@/contexts/AppDataContext';
import type { BatchGroupItem, CreateBatchResponse, Product } from '@/types/domain';

export interface BatchDraftItem {
  product: Product;
  quantity: number;
  packageQuantity: number;
  avgStandardQuantity: number;
  manufacturingDate: string;
  expiryDate: string;
  shelfLocationId: string | number | null;
  warehouseId: string | number | null;
}

interface BatchCreationContextValue {
  items: BatchDraftItem[];
  operationId: string;
  addProduct: (product: Product) => void;
  removeProduct: (productId: string | number) => void;
  updateItem: (productId: string | number, patch: Partial<BatchDraftItem>) => void;
  reset: () => void;
  toPayload: () => BatchGroupItem[];
  lastCreated: CreateBatchResponse | null;
  setLastCreated: (value: CreateBatchResponse | null) => void;
}

const BatchCreationContext = createContext<BatchCreationContextValue | null>(null);

/** Stable per-draft key so a retried submit cannot create the same batch twice. */
const makeOperationId = () => `batch-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const today = new Date();
const defaultMfg = today.toISOString().slice(0, 10);
const defaultExpiry = new Date(today.getTime() + 365 * 86400000).toISOString().slice(0, 10);

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

export function BatchCreationProvider({ children }: PropsWithChildren) {
  const { uoms } = useAppData();
  const [items, setItems] = useState<BatchDraftItem[]>([]);
  const [operationId, setOperationId] = useState(makeOperationId);
  const [lastCreated, setLastCreated] = useState<CreateBatchResponse | null>(null);

  const uomNamesById = useMemo(() => {
    const map = new Map<string, string>();
    for (const uom of uoms) map.set(String(uom.id), uom.name);
    return map;
  }, [uoms]);

  const addProduct = useCallback((product: Product) => {
    setItems((current) => {
      if (current.some((item) => item.product.id === product.id)) return current;
      return [
        ...current,
        {
          product,
          quantity: 1,
          packageQuantity: 25,
          avgStandardQuantity: 25,
          manufacturingDate: defaultMfg,
          expiryDate: defaultExpiry,
          shelfLocationId: null,
          warehouseId: null,
        },
      ];
    });
  }, []);

  const removeProduct = useCallback((productId: string | number) => {
    setItems((current) => current.filter((item) => item.product.id !== productId));
  }, []);

  const updateItem = useCallback((productId: string | number, patch: Partial<BatchDraftItem>) => {
    setItems((current) => current.map((item) => (item.product.id === productId ? { ...item, ...patch } : item)));
  }, []);

  const reset = useCallback(() => {
    setItems([]);
    setOperationId(makeOperationId());
    setLastCreated(null);
  }, []);

  const toPayload = useCallback(
    () =>
      items.map((item) => {
        const label = item.product.grade || item.product.name;
        if (item.shelfLocationId === null || item.shelfLocationId === undefined) {
          throw new Error(`Select a storage location for ${label}.`);
        }
        if (item.warehouseId === null || item.warehouseId === undefined) {
          throw new Error(`Select a storage location inside a godown for ${label}.`);
        }
        const uom =
          item.product.bag_quantity_id == null
            ? ''
            : uomNamesById.get(String(item.product.bag_quantity_id)) ?? '';
        if (!uom) throw new Error(`No UOM is configured for ${label}.`);
        if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 1000) {
          throw new Error(`${label}: number of packages must be a whole number between 1 and 1000.`);
        }
        if (
          !Number.isFinite(item.packageQuantity) ||
          item.packageQuantity <= 0 ||
          item.packageQuantity > 1_000_000
        ) {
          throw new Error(`${label}: package size must be greater than 0.`);
        }
        if (
          !Number.isFinite(item.avgStandardQuantity) ||
          item.avgStandardQuantity < 0 ||
          item.avgStandardQuantity > 1_000_000
        ) {
          throw new Error(`${label}: average quantity must be between 0 and 1,000,000.`);
        }
        if (
          !isValidIsoDate(item.manufacturingDate) ||
          !isValidIsoDate(item.expiryDate) ||
          item.expiryDate < item.manufacturingDate
        ) {
          throw new Error(
            `${label}: enter a valid manufacturing date and an expiry date on or after it.`,
          );
        }
        return {
          product_id: item.product.id,
          quantity: item.quantity,
          package_quantity: item.packageQuantity,
          uom,
          shelf_location_id: item.shelfLocationId,
          warehouse_id: item.warehouseId,
          avg_standard_quantity: item.avgStandardQuantity,
          manufacturing_date: item.manufacturingDate,
          expiry_date: item.expiryDate,
        };
      }),
    [items, uomNamesById],
  );

  const value = useMemo(
    () => ({ items, operationId, addProduct, removeProduct, updateItem, reset, toPayload, lastCreated, setLastCreated }),
    [items, operationId, addProduct, removeProduct, updateItem, reset, toPayload, lastCreated],
  );

  return <BatchCreationContext.Provider value={value}>{children}</BatchCreationContext.Provider>;
}

export function useBatchCreation(): BatchCreationContextValue {
  const value = useContext(BatchCreationContext);
  if (!value) throw new Error('useBatchCreation must be used inside <BatchCreationProvider>.');
  return value;
}
