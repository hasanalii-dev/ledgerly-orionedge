import { useSyncExternalStore } from "react";

export interface MobileDockBulkActions {
  count: number;
  isSnoozedTab: boolean;
  onSnoozePreset: (days: number) => void;
  onOpenCustomSnooze: () => void;
  onWakeUp: () => void;
  onDismiss: () => void;
  onClear: () => void;
}

export interface MobileDockSaveActions {
  hasChanges: boolean;
  saving?: boolean;
  label?: string;
  onSave: () => void;
  onDiscard: () => void;
}

let currentBulkActions: MobileDockBulkActions | null = null;
let currentSaveActions: MobileDockSaveActions | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((fn) => fn());
}

export function setMobileDockBulkActions(actions: MobileDockBulkActions | null) {
  currentBulkActions = actions;
  emit();
}

export function useMobileDockBulkActions(): MobileDockBulkActions | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => currentBulkActions,
    () => null,
  );
}

export function setMobileDockSaveActions(actions: MobileDockSaveActions | null) {
  currentSaveActions = actions;
  emit();
}

export function useMobileDockSaveActions(): MobileDockSaveActions | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => currentSaveActions,
    () => null,
  );
}
