"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";

const PAGES_CACHE = "sc-pages-v1";

/**
 * Registers the offline service worker (public/sw.js, Group 4g) in
 * production builds, and deletes the saved pages after sign-out
 * (`?signed_out=1`) so the next person on this device can't see them.
 */
export function ServiceWorker() {
  const pathname = usePathname();
  const params = useSearchParams();

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (params.get("signed_out") !== "1") return;
    if ("caches" in window) void caches.delete(PAGES_CACHE);
    navigator.serviceWorker?.controller?.postMessage("clear-pages");
  }, [pathname, params]);

  return null;
}
