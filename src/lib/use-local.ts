"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

// Giá trị lưu trên trình duyệt (localStorage) dùng như state; trình duyệt chặn lưu thì giữ trong bộ nhớ cho lần xem này.
const listeners = new Set<() => void>();
const memory = new Map<string, string>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}

/** `fallback` phải là hằng số (khai báo ngoài component). */
export function useLocal<T>(key: string, fallback: T): [T, (v: T) => void] {
  const raw = useSyncExternalStore(
    subscribe,
    () => readRaw(key),
    () => null,
  );
  const value = useMemo(() => {
    if (raw == null) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }, [raw, fallback]);
  const set = useCallback(
    (v: T) => {
      const s = JSON.stringify(v);
      memory.set(key, s);
      try {
        localStorage.setItem(key, s);
      } catch {
        /* chỉ giữ trong bộ nhớ */
      }
      listeners.forEach((l) => l());
    },
    [key],
  );
  return [value, set];
}
