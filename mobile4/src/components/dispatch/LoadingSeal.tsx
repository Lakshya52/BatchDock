import { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, Alert, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { X } from 'lucide-react-native';

import { useLoading } from '@/contexts/LoadingContext';
import { useAsyncData } from '@/hooks/useAsyncData';
import { domainApi } from '@/services/domain';

export function LoadingSeal() {
  const { activeSession, refresh: refreshSessions } = useLoading();
  const { data: orders } = useAsyncData(domainApi.dispatchOrders, [activeSession?.id]);
  const order = (orders ?? []).find(
    (o) => o.id === activeSession?.order_id || o.id === activeSession?.dispatch_order_id,
  );

  const [seal, setSeal] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [container, setContainer] = useState('');
  const [busy, setBusy] = useState(false);

  // Prefill from the transport details captured when the dispatch order was
  // created; keep them editable in case the vehicle changed at the gate.
  useEffect(() => {
    setDriverName(String(order?.driver_name ?? ''));
    setDriverPhone(String(order?.driver_phone ?? ''));
    setVehicle(String(order?.vehicle_number ?? ''));
    setContainer(String(order?.container_number ?? ''));
    setSeal('');
  }, [activeSession?.id, order?.id]);

  const finalise = async (outcome: 'DISPATCHED' | 'NOT_DISPATCHED') => {
    if (!activeSession) {
      Alert.alert('No active session', 'Start loading before sealing a vehicle.');
      return;
    }
    if (outcome === 'DISPATCHED' && !seal.trim()) {
      Alert.alert('Seal number required', 'Enter the seal number to continue.');
      return;
    }
    if (!driverName.trim() || !vehicle.trim() || !container.trim()) {
      Alert.alert(
        'Transporter details required',
        'Enter the transporter name, vehicle number and container number.',
      );
      return;
    }
    setBusy(true);
    try {
      await domainApi.finaliseSession(activeSession.id, {
        driver_name: driverName.trim(),
        driver_phone: driverPhone.trim() || undefined,
        vehicle_number: vehicle.trim(),
        container_number: container.trim(),
        seal_number: seal.trim() || undefined,
        outcome,
      });
      await refreshSessions();
      router.replace('/loading');
      Alert.alert(
        outcome === 'DISPATCHED' ? 'Dispatch complete' : 'Loading closed',
        outcome === 'DISPATCHED'
          ? 'The load has been finalised and dispatched.'
          : 'The load was closed as not dispatched.',
      );
    } catch (cause) {
      Alert.alert('Finalise failed', cause instanceof Error ? cause.message : 'Unable to finalise.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="flex-1 justify-center bg-[#eef1f7] px-6">
      <View className="absolute inset-x-0 top-0 opacity-30" pointerEvents="none">
        <View className="px-6 pt-6">
          <View className="h-8 w-48 rounded-lg bg-[#cfd4e0]" />
          <View className="mt-6 h-12 rounded-xl bg-[#dfe3ee]" />
          <View className="mt-4 h-40 rounded-2xl bg-[#d9f3e8]" />
        </View>
      </View>

      <View className="w-full rounded-2xl border border-brand bg-canvas p-5 shadow-lg">
        <View className="flex-row items-start justify-between">
          <View>
            <Text className="text-base font-lexend text-ink">Order :</Text>
            <Text className="mt-1 text-lg font-lexend-bold text-ink">#{activeSession?.order_number ?? ''}</Text>
          </View>
          <Pressable onPress={() => router.back()} accessibilityLabel="Close">
            <X size={22} color="#14204b" />
          </Pressable>
        </View>

        <View className="mt-4">
          <Text className="text-[10px] font-lexend text-muted">
            Vehicle: {vehicle.trim() || String(order?.vehicle_number ?? '') || 'Not set'}
          </Text>
          <Text className="text-[10px] font-lexend text-muted">
            Container: {container.trim() || String(order?.container_number ?? '') || 'Not set'}
          </Text>
          <Text className="text-[10px] font-lexend text-muted">
            Batch: {String(activeSession?.batch_number ?? '')}
          </Text>
        </View>

        <Text className="mt-4 text-[10px] font-lexend-semibold text-ink">Transporter Name</Text>
        <TextInput
          value={driverName}
          onChangeText={setDriverName}
          placeholder="Transporter name"
          className="mt-1 h-10 rounded-lg bg-[#dfe1e7] px-4 font-lexend text-sm text-ink"
        />

        <Text className="mt-3 text-[10px] font-lexend-semibold text-ink">Transporter Mobile</Text>
        <TextInput
          value={driverPhone}
          onChangeText={setDriverPhone}
          placeholder="Driver mobile number"
          keyboardType="phone-pad"
          className="mt-1 h-10 rounded-lg bg-[#dfe1e7] px-4 font-lexend text-sm text-ink"
        />

        <View className="mt-3 flex-row gap-3">
          <View className="flex-1">
            <Text className="text-[10px] font-lexend-semibold text-ink">Vehicle Number</Text>
            <TextInput
              value={vehicle}
              onChangeText={setVehicle}
              placeholder="Vehicle no."
              autoCapitalize="characters"
              className="mt-1 h-10 rounded-lg bg-[#dfe1e7] px-3 font-lexend text-sm text-ink"
            />
          </View>
          <View className="flex-1">
            <Text className="text-[10px] font-lexend-semibold text-ink">Container Number</Text>
            <TextInput
              value={container}
              onChangeText={setContainer}
              placeholder="Container no."
              autoCapitalize="characters"
              className="mt-1 h-10 rounded-lg bg-[#dfe1e7] px-3 font-lexend text-sm text-ink"
            />
          </View>
        </View>

        <Text className="mt-3 text-[10px] font-lexend-semibold text-ink">Seal Number</Text>
        <TextInput
          value={seal}
          onChangeText={setSeal}
          placeholder="Enter Seal Number"
          className="mt-1 h-10 rounded-lg bg-[#dfe1e7] px-4 font-lexend text-sm text-ink"
        />

        {busy ? <ActivityIndicator className="mt-4" color="#0b218c" /> : null}
        <Pressable
          onPress={() => void finalise('DISPATCHED')}
          disabled={busy}
          className="mt-5 h-11 items-center justify-center rounded-lg bg-[#0ba178]">
          <Text className="text-base font-lexend-semibold text-white">Mark Dispatched</Text>
        </Pressable>
        <Pressable
          onPress={() => void finalise('NOT_DISPATCHED')}
          disabled={busy}
          className="mt-2 h-11 items-center justify-center rounded-lg border border-[#d33b4a]">
          <Text className="text-base font-lexend-semibold text-[#d33b4a]">Mark Not Dispatched</Text>
        </Pressable>
      </View>
    </View>
  );
}
