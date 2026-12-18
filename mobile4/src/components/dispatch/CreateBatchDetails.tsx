import { useEffect } from 'react';
import { View, Text } from 'react-native';
import { router } from 'expo-router';

import { LocationPicker } from '@/components/common/LocationPicker';
import { ScreenTitle, SectionHeading } from '@/components/common/Primitives';
import { useAppData } from '@/contexts/AppDataContext';
import { useBatchCreation } from '@/contexts/BatchCreationContext';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { WorkflowShell } from './WorkflowShell';
import { BatchStepper } from './BatchStepper';
import { StepActions } from './StepActions';
import { DatePickerField } from './DatePickerField';

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

export function CreateBatchDetails() {
  const { items, updateItem } = useBatchCreation();
  const { refresh, shelfLocations, warehouseByShelfLocation } = useAppData();
  const { refreshing, refresh: onRefresh } = usePullRefresh(refresh);

  // Give every product a location automatically on entry. Already-picked
  // locations are kept, and each auto-assigned slot is used only once. Only
  // shelf locations that belong to a storage rack cell (and therefore to a
  // godown) are offered, because the backend stores the batch under the
  // location's godown.
  useEffect(() => {
    if (!shelfLocations.length) return;
    const used = new Set(
      items
        .map((item) => item.shelfLocationId)
        .filter((id): id is string | number => id != null)
        .map(String),
    );

    for (const item of items) {
      if (item.shelfLocationId != null) {
        if (item.warehouseId == null) {
          const mapped = warehouseByShelfLocation[String(item.shelfLocationId)];
          if (mapped != null) updateItem(item.product.id, { warehouseId: mapped });
        }
        continue;
      }
      const next = shelfLocations.find(
        (location) =>
          warehouseByShelfLocation[String(location.id)] != null &&
          !used.has(String(location.id)),
      );
      if (!next) break;
      used.add(String(next.id));
      updateItem(item.product.id, {
        shelfLocationId: next.id,
        warehouseId: warehouseByShelfLocation[String(next.id)],
      });
    }
  }, [items, shelfLocations, warehouseByShelfLocation, updateItem]);

  const itemError = (item: (typeof items)[number]): string | null => {
    const label = item.product.grade || item.product.name;
    if (item.shelfLocationId == null || item.warehouseId == null) {
      return `${label}: select a storage location inside a godown.`;
    }
    if (!isValidIsoDate(item.manufacturingDate) || !isValidIsoDate(item.expiryDate)) {
      return `${label}: select both manufacturing and expiry dates.`;
    }
    if (item.expiryDate < item.manufacturingDate) {
      return `${label}: expiry date must be on or after the manufacturing date.`;
    }
    return null;
  };

  const detailsError = items.map(itemError).find((message): message is string => Boolean(message)) ?? null;

  return (
    <WorkflowShell
      refreshing={refreshing}
      onRefresh={onRefresh}
      footer={
        <>
          {detailsError ? (
            <Text className="mb-3 text-center text-sm text-red-600">{detailsError}</Text>
          ) : null}
          <StepActions
            onPrevious={() => router.push('/batches/create/quantity')}
            onNext={() => router.push('/batches/create/preview')}
            nextDisabled={items.length === 0 || detailsError !== null}
          />
        </>
      }>
      <ScreenTitle>Create a Stock Batch</ScreenTitle>
      <BatchStepper active={3} />
      <View className="mt-7">
        <SectionHeading>Enter Details Of Products</SectionHeading>
      </View>

      {items.map((item) => (
        <View key={item.product.id} className="mt-4 overflow-hidden rounded-2xl border border-[#0ba178] bg-canvas">
          <View className="bg-[#0ba178] px-4 py-3">
            <Text className="text-sm font-lexend-semibold text-white">{item.product.grade || item.product.name}</Text>
            <Text className="text-[10px] font-lexend text-white/80">SKU : {item.product.sku}</Text>
          </View>
          <View className="px-4 py-3">
            <View className="flex-row gap-3">
              <View className="flex-1">
                <Text className="text-[10px] font-lexend-semibold text-ink">Manufacturing Date</Text>
                <DatePickerField
                  label="Manufacturing Date"
                  value={item.manufacturingDate}
                  onChange={(v) => updateItem(item.product.id, { manufacturingDate: v })}
                  maximumDate={item.expiryDate}
                />
              </View>
              <View className="flex-1">
                <Text className="text-[10px] font-lexend-semibold text-ink">Expiry Date</Text>
                <DatePickerField
                  label="Expiry Date"
                  value={item.expiryDate}
                  onChange={(v) => updateItem(item.product.id, { expiryDate: v })}
                  minimumDate={item.manufacturingDate}
                />
              </View>
            </View>
            <View className="mt-3">
              <Text className="text-[10px] font-lexend-semibold text-ink">Location Stored At</Text>
              <LocationPicker
                value={item.shelfLocationId}
                onSelect={(shelfLocationId, warehouseId) =>
                  updateItem(item.product.id, { shelfLocationId, warehouseId })
                }
              />
            </View>
          </View>
        </View>
      ))}
      {items.length === 0 ? <Text className="mt-6 text-center text-sm text-muted">No products selected.</Text> : null}
    </WorkflowShell>
  );
}
