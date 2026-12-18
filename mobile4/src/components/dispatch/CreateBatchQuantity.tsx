import { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import { router } from 'expo-router';
import { Minus, Plus } from 'lucide-react-native';

import { ScreenTitle, SectionHeading } from '@/components/common/Primitives';
import { useAppData } from '@/contexts/AppDataContext';
import { useBatchCreation } from '@/contexts/BatchCreationContext';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import type { Product } from '@/types/domain';
import { WorkflowShell } from './WorkflowShell';
import { BatchStepper } from './BatchStepper';
import { StepActions } from './StepActions';

function NumberField({
  label,
  value,
  onChange,
  unit = '',
  showStepper = false,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  unit?: string;
  showStepper?: boolean;
}) {
  // Keep the raw text while editing so the field can be emptied and decimals
  // can be typed; the numeric value is committed on every valid change.
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(String(value));
  }, [value, focused]);

  const handleChange = (text: string) => {
    const cleaned = showStepper
      ? text.replace(/[^0-9]/g, '')
      : text.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
    setDraft(cleaned);
    const parsed = Number(cleaned);
    onChange(Number.isFinite(parsed) ? parsed : 0);
  };

  const handleBlur = () => {
    setFocused(false);
    const normalized = String(Number(draft) || 0);
    setDraft(normalized);
    onChange(Number(draft) || 0);
  };

  const handleStep = (delta: number) => {
    const next = Math.max(0, (Number(draft) || 0) + delta);
    setDraft(String(next));
    onChange(next);
  };

  const atZero = (Number(draft) || 0) <= 0;

  return (
    <View style={{ flex: 1 }}>
      <Text className="text-xs font-lexend-semibold text-ink">{label}</Text>
      <View
        style={{
          marginTop: 8,
          height: 48,
          flexDirection: 'row',
          alignItems: 'center',
          borderRadius: 12,
          borderWidth: 1,
          borderColor: focused ? '#0ba178' : '#dfe3ee',
          backgroundColor: showStepper ? '#ffffff' : '#f1f2f8',
          overflow: showStepper ? 'hidden' : 'visible',
          paddingHorizontal: showStepper ? 0 : 12,
        }}>
        {showStepper ? (
          <Pressable
            onPress={() => handleStep(-1)}
            disabled={atZero}
            accessibilityRole="button"
            accessibilityLabel={`Decrease ${label}`}
            accessibilityState={{ disabled: atZero }}
            hitSlop={4}
            style={({ pressed }) => ({
              width: 48,
              height: 46,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: '#f1f4fb',
              borderRightWidth: 1,
              borderRightColor: '#e6e9f2',
              opacity: atZero ? 0.35 : pressed ? 0.65 : 1,
            })}>
            <Minus size={18} color="#0b218c" strokeWidth={2.5} />
          </Pressable>
        ) : null}
        <TextInput
          value={draft}
          onChangeText={handleChange}
          onFocus={() => setFocused(true)}
          onBlur={handleBlur}
          keyboardType={showStepper ? 'number-pad' : 'decimal-pad'}
          selectTextOnFocus
          underlineColorAndroid="transparent"
          style={{
            flex: 1,
            minWidth: 0,
            height: 46,
            margin: 0,
            paddingVertical: 0,
            paddingHorizontal: 0,
            borderWidth: 0,
            outlineWidth: 0,
            textAlign: showStepper ? 'center' : 'left',
            backgroundColor: 'transparent',
            color: '#14204b',
            fontFamily: showStepper ? 'LexendDeca-Bold' : 'LexendDeca-Regular',
            fontSize: showStepper ? 18 : 14,
            includeFontPadding: false,
          }}
        />
        {showStepper ? (
          <Pressable
            onPress={() => handleStep(1)}
            accessibilityRole="button"
            accessibilityLabel={`Increase ${label}`}
            hitSlop={4}
            style={({ pressed }) => ({
              width: 48,
              height: 46,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: '#f1f4fb',
              borderLeftWidth: 1,
              borderLeftColor: '#e6e9f2',
              opacity: pressed ? 0.65 : 1,
            })}>
            <Plus size={18} color="#0b218c" strokeWidth={2.5} />
          </Pressable>
        ) : null}
        {!showStepper && unit ? (
          <Text className="ml-2 text-xs font-lexend text-muted">{unit}</Text>
        ) : null}
      </View>
    </View>
  );
}

export function CreateBatchQuantity() {
  const { items, updateItem } = useBatchCreation();
  const { refresh, uoms } = useAppData();
  const { refreshing, refresh: onRefresh } = usePullRefresh(refresh);

  // Products store a bag_quantity_id that points at the UOM master; resolve it
  // so the displayed unit always comes from the selected product.
  const uomNamesById = useMemo(() => {
    const map = new Map<string, string>();
    for (const uom of uoms) map.set(String(uom.id), uom.name);
    return map;
  }, [uoms]);

  const unitFor = (product: Product) => {
    const id = product.bag_quantity_id;
    return id == null ? '' : uomNamesById.get(String(id)) ?? '';
  };

  const validationError = useMemo(() => {
    const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
    if (totalQuantity > 10000) return 'A single batch can contain at most 10,000 QR-labelled units.';
    for (const item of items) {
      const label = item.product.grade || item.product.name;
      if (!unitFor(item.product)) return `${label}: no unit of measure is configured for this product.`;
      if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 1000) {
        return `${label}: number of packages must be a whole number between 1 and 1000.`;
      }
      if (
        !Number.isFinite(item.packageQuantity) ||
        item.packageQuantity <= 0 ||
        item.packageQuantity > 1_000_000
      ) {
        return `${label}: package size must be greater than 0.`;
      }
      if (
        !Number.isFinite(item.avgStandardQuantity) ||
        item.avgStandardQuantity < 0 ||
        item.avgStandardQuantity > 1_000_000
      ) {
        return `${label}: average quantity must be between 0 and 1,000,000.`;
      }
    }
    return null;
  }, [items, uomNamesById]);

  return (
    <WorkflowShell
      refreshing={refreshing}
      onRefresh={onRefresh}
      footer={
        <>
          {validationError ? (
            <Text className="mb-3 text-center text-sm text-red-600">{validationError}</Text>
          ) : null}
          <StepActions
            onPrevious={() => router.push('/batches/create/select')}
            onNext={() => router.push('/batches/create/details')}
            nextDisabled={items.length === 0 || Boolean(validationError)}
          />
        </>
      }>
      <ScreenTitle>Create a Stock Batch</ScreenTitle>
      <BatchStepper active={2} />
      <View className="mt-7">
        <SectionHeading>Select Quantity</SectionHeading>
      </View>

      {items.map((item) => {
        const uom = unitFor(item.product);
        const total = item.quantity * item.packageQuantity;
        return (
          <View key={item.product.id} className="mt-4 overflow-hidden rounded-2xl border border-[#0ba178] bg-canvas">
            <View className="flex-row items-center justify-between bg-[#0ba178] px-4 py-3">
              <View>
                <Text className="text-sm font-lexend-semibold text-white">{item.product.grade || item.product.name}</Text>
                <Text className="text-[10px] font-lexend text-white/80">SKU : {item.product.sku}</Text>
              </View>
              <View className="rounded-full bg-white/20 px-2 py-0.5">
                <Text className="text-[8px] font-lexend-semibold text-white">{item.product.name}</Text>
              </View>
            </View>
            <View className="px-4 py-3">
              <View className="flex-row gap-3">
                <NumberField
                  label="Package Size"
                  value={item.packageQuantity}
                  onChange={(v) => updateItem(item.product.id, { packageQuantity: v })}
                  unit={uom}
                />
              </View>
              <View className="mt-3 flex-row gap-3">
                <NumberField
                  label="Average Quantity"
                  value={item.avgStandardQuantity}
                  onChange={(v) => updateItem(item.product.id, { avgStandardQuantity: v })}
                  unit={uom}
                />
              </View>
              <View className="mt-4 flex-row gap-3">
                <NumberField
                  label="Number of Packages"
                  value={item.quantity}
                  onChange={(v) => updateItem(item.product.id, { quantity: v })}
                  // unit="Bags"
                  showStepper
                />
                </View>
              <View className="mt-4 flex-row gap-3">
                <View className="flex-1 justify-center rounded-lg bg-[#d9f3e8] px-3 py-2">
                  <Text className="text-[9px] font-lexend-semibold text-[#0b8c6f]">TOTAL MATERIAL QUANTITY</Text>
                  <Text className="mt-1 text-lg font-lexend-bold text-brand">{total} {uom}</Text>
                  <Text className="text-[9px] font-lexend text-muted">{`${item.quantity} bags × ${item.packageQuantity} ${uom} per bag`}</Text>
                </View>
              </View>
              <Text className="mt-3 text-[10px] font-lexend text-muted">
                {item.quantity} QR Labels Will Be Reserved For This Line.
              </Text>
            </View>
          </View>
        );
      })}
      {items.length === 0 ? <Text className="mt-6 text-center text-sm text-muted">No products selected.</Text> : null}
    </WorkflowShell>
  );
}
