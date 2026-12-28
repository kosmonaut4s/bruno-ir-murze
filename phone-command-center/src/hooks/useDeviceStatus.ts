import { useCallback, useEffect, useState } from 'react';
import * as Battery from 'expo-battery';
import * as Device from 'expo-device';
import { Paths } from 'expo-file-system';

export type DeviceStatus = {
  model: string;
  osVersion: string;
  totalMemory: number | null;
  storageTotal: number | null;
  storageFree: number | null;
  batteryLevel: number | null; // 0..1
  batteryState: Battery.BatteryState;
  lowPowerMode: boolean;
  updatedAt: Date | null;
};

function readStorage(): { total: number | null; free: number | null } {
  try {
    const total = Paths.totalDiskSpace;
    const free = Paths.availableDiskSpace;
    // 0 bedeutet "nicht lesbar" (z. B. Web), nicht "leerer Speicher".
    return total > 0 ? { total, free } : { total: null, free: null };
  } catch {
    return { total: null, free: null };
  }
}

// Liest echte Gerätewerte. Keine Dummy-Zahlen: was nicht lesbar ist, bleibt null.
export function useDeviceStatus() {
  const [status, setStatus] = useState<DeviceStatus>({
    model: [Device.manufacturer, Device.modelName].filter(Boolean).join(' ') || 'Unbekanntes Gerät',
    osVersion: Device.osVersion ?? '–',
    totalMemory: Device.totalMemory,
    storageTotal: null,
    storageFree: null,
    batteryLevel: null,
    batteryState: Battery.BatteryState.UNKNOWN,
    lowPowerMode: false,
    updatedAt: null,
  });
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const storage = readStorage();
      let power: Battery.PowerState | null = null;
      try {
        if (await Battery.isAvailableAsync()) power = await Battery.getPowerStateAsync();
      } catch {
        power = null;
      }
      setStatus((s) => ({
        ...s,
        storageTotal: storage.total,
        storageFree: storage.free,
        batteryLevel: power && power.batteryLevel >= 0 ? power.batteryLevel : null,
        batteryState: power?.batteryState ?? Battery.BatteryState.UNKNOWN,
        lowPowerMode: power?.lowPowerMode ?? false,
        updatedAt: new Date(),
      }));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    // Listener können auf nicht unterstützten Plattformen fehlen -> nicht abstürzen.
    const subs: { remove: () => void }[] = [];
    try {
      subs.push(
        Battery.addBatteryLevelListener(({ batteryLevel }) =>
          setStatus((s) => ({ ...s, batteryLevel: batteryLevel >= 0 ? batteryLevel : null }))),
        Battery.addBatteryStateListener(({ batteryState }) => setStatus((s) => ({ ...s, batteryState }))),
        Battery.addLowPowerModeListener(({ lowPowerMode }) => setStatus((s) => ({ ...s, lowPowerMode }))),
      );
    } catch {
      // Werte kommen dann nur per Pull-to-Refresh.
    }
    return () => subs.forEach((sub) => sub.remove());
  }, [refresh]);

  return { status, refresh, refreshing };
}
