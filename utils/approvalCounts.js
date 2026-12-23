import { useEffect, useLayoutEffect, useState } from "react";
import { getApprovalCounts } from "./adminFetchApi";

/**
 * Pending approval counts (Property / Project / Event Requests) shared by the whole panel:
 * - one copy for all pages: every admin page mounts its own sidebar, the badge keeps
 *   the last count instead of starting from 0 (no blink on page change)
 * - saved in sessionStorage: a full page reload shows the last count before the API answers
 * - checked every 15 sec while the tab is open, at once when the tab gets focus again,
 *   and right after approve / reject (refreshApprovalCounts)
 */

const STORAGE_KEY = "bm_approval_counts";
const POLL_MS = 15000;

let counts = null;
let timer = null;
let inflight = null;
const listeners = new Set();

const readStorage = () => {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null");
  } catch (error) {
    return null;
  }
};

const setCounts = (next) => {
  counts = next;

  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch (error) {
    // storage blocked: memory copy still works
  }

  listeners.forEach((listener) => listener(next));
};

const fetchCounts = () => {
  if (!inflight) {
    inflight = getApprovalCounts()
      .then((res) => res?.data && setCounts(res.data))
      .catch(() => {})
      .finally(() => {
        inflight = null;
      });
  }

  return inflight;
};

const onVisible = () => {
  if (document.visibilityState === "visible") fetchCounts();
};

const start = () => {
  fetchCounts();
  timer = setInterval(() => {
    // Hidden tab: no requests; caught up when it is shown again
    if (document.visibilityState === "visible") fetchCounts();
  }, POLL_MS);
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("focus", onVisible);
};

const stop = () => {
  clearInterval(timer);
  timer = null;
  document.removeEventListener("visibilitychange", onVisible);
  window.removeEventListener("focus", onVisible);
};

// After approve / reject / request changes: badge + lists update at once
export const refreshApprovalCounts = () => {
  if (typeof window === "undefined") return;

  // A request already on its way may still have the old numbers: ask again after it
  if (inflight) inflight.then(fetchCounts);
  else fetchCounts();
};

// Before the browser paints (no 0 -> count blink); plain effect on the server
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * { property_requests, project_requests, event_requests } (null = not allowed / not loaded)
 * enabled = false -> no requests (user cannot see any request list)
 */
export default function useApprovalCounts(enabled = true) {
  // Same first render on server and browser (hydration); real value set before paint
  const [value, setValue] = useState(counts || {});

  useIsoLayoutEffect(() => {
    if (!enabled) return;

    const saved = counts || readStorage();
    if (saved) {
      counts = counts || saved;
      setValue(saved);
    }

    listeners.add(setValue);
    if (listeners.size === 1) start();

    return () => {
      listeners.delete(setValue);
      if (listeners.size === 0) stop();
    };
  }, [enabled]);

  return value;
}
