"use client";

import { useSyncExternalStore } from "react";

// Whether the desktop sidebar is shrunk to the icon rail, remembered in localStorage. The top-bar toggle and the
// sidebar share it. Read through useSyncExternalStore so the server render (open) and the stored value never cause a
// hydration mismatch. Falls back to memory when storage is unavailable (private mode, blocked site data).
const STORAGE_KEY = "everdigitech.admin.sidebarCollapsed";
const listeners = new Set<() => void>();
let memoryValue = false;

function read() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored === null ? memoryValue : stored === "1";
  } catch {
    return memoryValue;
  }
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function write(collapsed: boolean) {
  memoryValue = collapsed;
  try {
    window.localStorage.setItem(STORAGE_KEY, collapsed ? "1" : "0");
  } catch {
    // Storage blocked: the in-memory value still works for this visit.
  }
  listeners.forEach((listener) => listener());
}

export const SIDEBAR_ID = "admin-sidebar";

/** [collapsed, setCollapsed]: the full sidebar by default, the icon rail when collapsed. */
export function useSidebarCollapsed() {
  const collapsed = useSyncExternalStore(subscribe, read, () => false);
  return [collapsed, write] as const;
}
