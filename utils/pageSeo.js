// Website page SEO (Admin -> SEO -> Page SEO): { key: { path, title, description, keywords } }
// Loaded in _app for every page; the page whose URL path matches gets its meta tags.

const CACHE_MS = 60 * 1000;

let cached = null; // { pages, time }
let pending = null;

const fetchPageSeo = async () => {
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}page-seo`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout ? AbortSignal.timeout(4000) : undefined,
    });
    const data = await response.json();

    if (response.ok && data?.data?.pages) {
      cached = { pages: data.data.pages, time: Date.now() };
    }
  } catch (error) {
    // API down / slow: keep the last list (pages without one fall back to their own tags)
  } finally {
    pending = null;
  }

  return cached?.pages || null;
};

/**
 * Browser: keep the list that came with the first HTML, so the first click does not wait for the API.
 */
export const primePageSeo = (pages) => {
  if (typeof window === "undefined" || cached || !pages) return;

  cached = { pages, time: Date.now() };
};

/**
 * Page SEO list, cached for a minute.
 * Server: waits for a fresh list when the cache is old (crawlers get current text).
 * Browser: never waits, answers from cache and refreshes in the background (navigation stays instant).
 */
export const loadPageSeo = async () => {
  const fresh = cached && Date.now() - cached.time < CACHE_MS;

  if (fresh) return cached.pages;

  if (!pending) pending = fetchPageSeo();

  if (typeof window !== "undefined") return cached?.pages || null;

  return pending;
};

// "/web/events" -> events page SEO (exact path; detail pages have their own SEO)
export const pageSeoFor = (pages, pathname) => {
  if (!pages || !pathname) return null;

  return Object.values(pages).find((page) => page?.path === pathname) || null;
};
