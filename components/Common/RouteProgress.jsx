import { useEffect, useState } from "react";
import { useRouter } from "next/router";

const pathOf = (url) => String(url).split(/[?#]/)[0];

/**
 * Thin bar at the top from the click until the new page opens (mounted once in pages/_app.js),
 * so a click on a slow connection never looks ignored.
 */
export default function RouteProgress() {
  const router = useRouter();
  const [active, setActive] = useState(false);

  useEffect(() => {
    let timer;

    const start = (url, { shallow } = {}) => {
      // Filters / tabs of the same page: no bar
      if (shallow || pathOf(url) === window.location.pathname) return;

      clearTimeout(timer);
      timer = setTimeout(() => setActive(true), 80); // instant pages: no flash
    };

    const stop = () => {
      clearTimeout(timer);
      setActive(false);
    };

    router.events.on("routeChangeStart", start);
    router.events.on("routeChangeComplete", stop);
    router.events.on("routeChangeError", stop);

    return () => {
      clearTimeout(timer);
      router.events.off("routeChangeStart", start);
      router.events.off("routeChangeComplete", stop);
      router.events.off("routeChangeError", stop);
    };
  }, [router.events]);

  if (!active) return null;

  return (
    <div data-route-progress role="progressbar" aria-label="Loading page" className="route-progress">
      <span />
    </div>
  );
}
