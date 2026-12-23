// Login is a popup only (components/Innerpages/StickyLoginForm, mounted for every page in _app).
// There is no login page: /login just opens this popup.
//
//   openLogin()                -> open the popup here (falls back to "/?login=1" if not ready yet)
//   loginUrl("/admin/leads")   -> "/?login=1&next=/admin/leads" for redirects / links
//   openLoginPopup("seller")   -> true when a popup opened (low level)
//
// Login type = the Buyer / Seller / Broker link clicked in the header. The popup sends it to the API,
// which lets in only accounts with that role. Opened from anywhere else: no type, any account.
const LOGIN_TITLES = { buyer: "Buyer Login", seller: "Seller Login", broker: "Broker Login" };

// "buyer" | "seller" | "broker", anything else (?login=1) -> ""
export const loginTypeFor = (type) => (Object.keys(LOGIN_TITLES).includes(type) ? type : "");

export const loginTitle = (type) => LOGIN_TITLES[type] || "Sign in to your account";

/**
 * Path of this website only. Browsers read "/\\site.com" and "/<tab>/site.com" as "//site.com" (another site).
 */
export const isSameSitePath = (value) => typeof value === "string" && /^\/(?!\/)[^\\\t\r\n]*$/.test(value);

/**
 * URL that opens the login popup, then goes to `next` after login
 */
export const loginUrl = (next = "") => {
  const safe = isSameSitePath(next) ? next : "";

  return safe && safe !== "/" ? `/?login=1&next=${encodeURIComponent(safe)}` : "/?login=1";
};

/**
 * Open the login popup on the current page. router: Next.js router (pages or navigation).
 */
export const openLogin = (router = null, next = "") => {
  if (openLoginPopup()) return true;

  // Popup script not loaded yet (first paint): go through the URL instead
  const url = loginUrl(next || (typeof window !== "undefined" ? window.location.pathname + window.location.search : ""));

  if (router?.push) router.push(url);
  else if (typeof window !== "undefined") window.location.href = url;

  return false;
};

const EVENT = "bm:open-login-popup";

export const openLoginPopup = (type = "") => {
  if (typeof window === "undefined") return false;

  const detail = { handled: false, type };
  window.dispatchEvent(new CustomEvent(EVENT, { detail })); // listeners run right away
  return detail.handled;
};

// Used by the popup: open(type) when the header asks. Returns a cleanup function.
export const onOpenLoginPopup = (open) => {
  const handler = (event) => {
    event.detail.handled = true;
    open(event.detail.type);
  };

  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
};
