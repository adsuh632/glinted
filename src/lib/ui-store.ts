"use client";

import { useSyncExternalStore } from "react";

/** Tiny in-memory UI state shared across layouts (not persisted). */
let drawerOpen = false;
const subs = new Set<() => void>();

export function setDrawerOpen(v: boolean) {
  if (drawerOpen === v) return;
  drawerOpen = v;
  subs.forEach((f) => f());
}

export function useDrawerOpen() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => drawerOpen,
    () => false,
  );
}
