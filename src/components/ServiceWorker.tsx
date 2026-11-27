"use client";
import { useEffect } from "react";

/** Registers the offline service worker (production builds only, to keep dev hot-reload clean). */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
