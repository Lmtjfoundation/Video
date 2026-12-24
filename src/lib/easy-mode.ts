"use client";
import { useCallback, useSyncExternalStore } from "react";

/**
 * Simple menu: shows only the most-used tools ("Start here") so the app isn't overwhelming. On by default for
 * subscribers, off by default for the owner; anyone can switch it in the menu. Remembered on this device.
 */
const KEY = "vueio-simple-menu";
const EVENT = "vueio-simple-menu";

function read(): "on" | "off" | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "on" || v === "off" ? v : null;
  } catch {
    return null;
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** [simple menu on?, set it]. `isAdmin` decides the default before the person has chosen. */
export function useSimpleMenu(isAdmin: boolean): [boolean, (on: boolean) => void] {
  const saved = useSyncExternalStore(subscribe, read, () => null);
  const on = saved === null ? !isAdmin : saved === "on";
  const set = useCallback((v: boolean) => {
    try {
      localStorage.setItem(KEY, v ? "on" : "off");
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [on, set];
}
