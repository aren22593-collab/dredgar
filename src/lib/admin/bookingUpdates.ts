"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { Booking } from "@/types/domain";

/**
 * Keeps an open admin page up to date: requests from the website (and answers
 * given in Telegram) appear by themselves. One small request every 20 seconds
 * while the page is visible, and at once when the doctor comes back to it.
 */
const POLL_MS = 20_000;
const NONE: Booking[] = [];

let pending: Booking[] = NONE;
let version: string | null = null;
let timer: number | undefined;
const pendingListeners = new Set<() => void>();
const changeListeners = new Set<() => void>();

/** Reads the waiting requests now. Errors are ignored: the next round tries again. */
export async function refreshBookingUpdates() {
  try {
    // Plain fetch: a background check must not throw the doctor out to the login page.
    const response = await fetch("/api/admin/bookings/updates", { cache: "no-store" });
    if (!response.ok) return;
    const data = (await response.json()) as { pending: Booking[]; version: string };
    if (data.version === version) return;
    const first = version === null;
    version = data.version;
    pending = data.pending;
    pendingListeners.forEach((listener) => listener());
    if (!first) changeListeners.forEach((listener) => listener());
  } catch {
    // Offline for a moment.
  }
}

const onVisible = () => {
  if (document.visibilityState === "visible") void refreshBookingUpdates();
};

const subscribePending = (listener: () => void) => {
  pendingListeners.add(listener);
  if (pendingListeners.size === 1) {
    void refreshBookingUpdates();
    timer = window.setInterval(onVisible, POLL_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
  }
  return () => {
    pendingListeners.delete(listener);
    if (pendingListeners.size === 0) {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    }
  };
};

/** Requests waiting for the doctor's answer, the nearest visit first. */
export const usePendingBookings = () =>
  useSyncExternalStore(subscribePending, () => pending, () => NONE);

/** Calls back when any booking was added or changed elsewhere (website, Telegram, another device). */
export function useBookingsChanged(onChange: () => void) {
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  }, [onChange]);
  useEffect(() => {
    const listener = () => latest.current();
    changeListeners.add(listener);
    return () => {
      changeListeners.delete(listener);
    };
  }, []);
}
