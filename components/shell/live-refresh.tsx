"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Listens to a server push stream and refreshes the current page's data when something changed.
 * The connection is closed when the component leaves the page, so no listeners are left behind.
 */
export function LiveRefresh({ url }: { url: string }) {
  const router = useRouter();
  useEffect(() => {
    if (typeof EventSource === "undefined") return;
    const source = new EventSource(url);
    let first = true;
    source.onmessage = () => {
      // The first message is the current state when the page opens; later ones mean something changed.
      if (first) { first = false; return; }
      router.refresh();
    };
    return () => source.close();
  }, [url, router]);
  return null;
}
