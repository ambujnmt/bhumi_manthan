import { useEffect } from "react";

/**
 * HeroUI <Link> does not prefetch like next/link, so the page code was downloaded only after
 * the click. Here it starts when the pointer reaches any link of this site (or on touch / focus),
 * so the page is usually ready by the time of the click. Production only (Next.js rule).
 */
export default function usePrefetchLinks(router) {
  useEffect(() => {
    const done = new Set();

    const prefetch = (event) => {
      const link = event.target?.closest?.("a[href]");

      if (!link || link.origin !== window.location.origin || link.target === "_blank" || link.hasAttribute("download")) {
        return;
      }

      const url = link.pathname + link.search;

      if (link.pathname === window.location.pathname || done.has(url)) return;

      done.add(url);
      router.prefetch(url).catch(() => done.delete(url));
    };

    const events = ["pointerover", "touchstart", "focusin"];
    events.forEach((name) => document.addEventListener(name, prefetch, { passive: true }));

    return () => events.forEach((name) => document.removeEventListener(name, prefetch));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
