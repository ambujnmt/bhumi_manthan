import { useEffect, useState } from "react";
import { detectLocation } from "./fetchApi";

const STORAGE_KEY = "bm_user_location";
// Saved location is only for an instant first paint; it is re-checked on every page
const CACHE_MINUTES = 30;
const DETECT_TIMEOUT = 6000;
// Components mounting together (home sections, header) share one detect request
const SHARE_MS = 60 * 1000;

const readCache = () => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null");

    if (saved && Date.now() - saved.time < CACHE_MINUTES * 60 * 1000) {
      return saved;
    }
  } catch (error) {
    // storage blocked / bad JSON -> detect again
  }

  return null;
};

const writeCache = (value) => {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ ...value, time: Date.now() }));
  } catch (error) {
    // storage blocked -> location is detected again next page load
  }
};

const roundPoint = (latitude, longitude) => ({
  latitude: Number(latitude.toFixed(6)),
  longitude: Number(longitude.toFixed(6)),
});

let detectRequest = null;
let detectStartedAt = 0;

/**
 * Detect from IP (city level, can be 10-20 km off). Resolves:
 *   { latitude, longitude, city, state, source: "ip" } -> found
 *   null                                                -> IP has no location
 *   undefined                                           -> request failed (keep what we have)
 */
const loadIpLocation = () => {
  if (detectRequest && Date.now() - detectStartedAt < SHARE_MS) {
    return detectRequest;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DETECT_TIMEOUT);

  detectStartedAt = Date.now();
  detectRequest = detectLocation(controller.signal)
    .then((data) => {
      const latitude = Number(data?.latitude);
      const longitude = Number(data?.longitude);

      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        return null;
      }

      return {
        ...roundPoint(latitude, longitude),
        city: data.city || null,
        state: data.state || null,
        source: "ip",
      };
    })
    .catch(() => {
      detectRequest = null; // failed -> try again next time
      return undefined;
    })
    .finally(() => clearTimeout(timer));

  return detectRequest;
};

let gpsRequest = null;
let gpsStartedAt = 0;

/**
 * Exact location from the browser (GPS / Wi-Fi). The browser asks "Allow location" once;
 * allowed -> remembered for the site, denied -> null (IP location is used).
 * Needs https (or localhost).
 */
const loadGpsLocation = () => {
  if (gpsRequest && Date.now() - gpsStartedAt < SHARE_MS) {
    return gpsRequest;
  }

  gpsStartedAt = Date.now();
  gpsRequest = new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve(null);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          ...roundPoint(position.coords.latitude, position.coords.longitude),
          // Exact point: IP city name may be wrong here, so no city
          city: null,
          state: null,
          source: "gps",
        }),
      () => {
        gpsRequest = null; // denied / timed out -> try again on next page
        resolve(null);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 5 * 60 * 1000 }
    );
  });

  return gpsRequest;
};

// Same place (about 1 km) -> keep the old object so lists don't reload
const samePlace = (a, b) =>
  (!a && !b) ||
  Boolean(a && b && Math.abs(a.latitude - b.latitude) < 0.01 && Math.abs(a.longitude - b.longitude) < 0.01);

/**
 * Visitor location for nearby listings (nearest first, then farther).
 *
 * 1. Saved location (sessionStorage) -> shown instantly
 * 2. IP location (GET /api/location/detect) -> quick, city level
 * 3. Browser GPS (asks "Allow location" once) -> exact, replaces the IP location
 *
 * Checked again on every page: place changed (moved / VPN / network) -> lists reload.
 *
 * ready = false   -> still detecting
 * location = null -> not found (show normal lists)
 * location.source = "gps" | "ip"
 */
export default function useUserLocation() {
  const [state, setState] = useState({ ready: false, location: null });

  useEffect(() => {
    let active = true;
    let hasGps = false;

    const cached = readCache();

    if (cached?.location) {
      setState({ ready: true, location: cached.location });
    }

    const apply = (location) =>
      setState((previous) =>
        previous.ready && samePlace(previous.location, location) ? previous : { ready: true, location }
      );

    // Exact GPS location always wins
    loadGpsLocation().then((location) => {
      if (!active || !location) return;

      hasGps = true;
      writeCache({ location });
      apply(location);
    });

    // IP location: only until (or unless) GPS is known
    loadIpLocation().then((location) => {
      if (!active || hasGps) return;

      // Saved GPS location is better than IP -> keep it while GPS re-checks
      if (cached?.location?.source === "gps") return;

      // Check failed -> keep saved location (or none)
      if (location === undefined) {
        if (!cached?.location) setState({ ready: true, location: null });
        return;
      }

      writeCache({ location }); // null -> old saved location is no longer right
      apply(location);
    });

    return () => {
      active = false;
    };
  }, []);

  return state;
}
