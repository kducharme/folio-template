"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { trackViewEnd, trackViewStart } from "@/lib/track-client";

/** Records each page the visitor opens and how long it was actually visible:
 *  time in a background tab doesn't count. The end is sent on navigation, and
 *  by beacon when the tab is hidden, so closing the tab still records it. */
export function PageTracker() {
  const pathname = usePathname();

  useEffect(() => {
    let id: string | null = null;
    let visibleMs = 0;
    let since = document.visibilityState === "visible" ? performance.now() : null;
    let ended = false;
    const idPromise = trackViewStart(pathname).then((v) => (id = v));

    const elapsed = () => visibleMs + (since !== null ? performance.now() - since : 0);

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        if (since !== null) visibleMs += performance.now() - since;
        since = null;
        /* A hidden tab may never come back; record what we have so far. */
        if (id) trackViewEnd(id, visibleMs, true);
      } else {
        since = performance.now();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      if (ended) return;
      ended = true;
      const total = elapsed();
      if (id) trackViewEnd(id, total);
      else void idPromise.then((v) => v && trackViewEnd(v, total));
    };
  }, [pathname]);

  return null;
}
