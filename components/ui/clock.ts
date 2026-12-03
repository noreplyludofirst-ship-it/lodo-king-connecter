"use client";
import { useSyncExternalStore } from "react";

const subscribe = (callback: () => void) => {
  const id = setInterval(callback, 500);
  return () => clearInterval(id);
};

/**
 * The current time, ticking every half second. The server and the first browser render both use 0,
 * so the markup always matches; the real time takes over right after the page loads.
 */
export function useNow(): number {
  return useSyncExternalStore(subscribe, () => Date.now(), () => 0);
}
