import { useEffect, useRef, useState } from "react";
import { FaPlay } from "react-icons/fa";

const ID_PATTERN = /^[\w-]+$/;

/**
 * Video link -> silent, looping embed (an ad plays by itself, like a GIF).
 * Only the video id from the link reaches the iframe, never the link itself.
 * Not YouTube / Vimeo -> null (shown as a "Watch video" link)
 */
export const adEmbedUrl = (link) => {
  let url;

  try {
    url = new URL(link);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^(www\.|m\.)/, "");
  const parts = url.pathname.split("/").filter(Boolean);

  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = parts.find((part) => /^\d+$/.test(part));
    return id ? `https://player.vimeo.com/video/${id}?autoplay=1&muted=1&loop=1&background=1` : null;
  }

  let id = null;

  if (host === "youtu.be") {
    id = parts[0];
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id = ["embed", "shorts", "live", "v"].includes(parts[0]) ? parts[1] : url.searchParams.get("v");
  }

  return id && ID_PATTERN.test(id)
    ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&controls=0&playsinline=1&rel=0`
    : null;
};

const isVideoFile = (link) => /\.(mp4|webm|mov)$/i.test(String(link).split(/[?#]/)[0]);

// ---------- Google AdSense ----------
const ADSENSE_SCRIPT = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js";
const ADSENSE_CLIENT = /^ca-pub-\d{6,24}$/;
const ADSENSE_SLOT = /^\d{4,24}$/;
// Narrowest AdSense ad (120x600 skyscraper). A thinner box makes Google throw
// "TagError: No slot size for availableWidth=..." from its own script (cannot be caught),
// so a box narrower than this never asks for an ad.
const ADSENSE_MIN_WIDTH = 120;

// Google's script, added once per page (async, like the AdSense code)
const loadAdsenseScript = (client) => {
  if (document.querySelector(`script[src^="${ADSENSE_SCRIPT}"]`)) return;

  const script = document.createElement("script");
  script.async = true;
  script.src = `${ADSENSE_SCRIPT}?client=${encodeURIComponent(client)}`;
  script.crossOrigin = "anonymous";
  document.head.appendChild(script);
};

/**
 * One AdSense ad unit, built from the values saved in Admin -> Ads (never admin-typed HTML).
 * adsense = { client, slot, format?, layout?, layout_key?, full_width_responsive?, width?, height? }
 * Asks Google for the ad only once the box is on screen with a width (a hidden copy, e.g. the
 * desktop column on a phone, never asks: AdSense fails on a zero-width box).
 * Google shows nothing on localhost / a site not approved in AdSense.
 */
export function AdSenseUnit({ adsense, className = "" }) {
  const ref = useRef(null);
  const valid = Boolean(adsense && ADSENSE_CLIENT.test(adsense.client || "") && ADSENSE_SLOT.test(String(adsense.slot || "")));
  const fixed = Boolean(adsense?.width && adsense?.height);

  useEffect(() => {
    const ins = ref.current;
    if (!valid || !ins) return undefined;

    let pushed = false;
    const push = () => {
      if (pushed || ins.getAttribute("data-adsbygoogle-status")) return;

      // Fixed size unit needs its full width; responsive needs at least the smallest ad width.
      // Too narrow (hidden copy on a phone, thin side column): wait, asked again if the box grows.
      const needed = fixed ? Number(adsense.width) : ADSENSE_MIN_WIDTH;
      if ((ins.parentElement?.offsetWidth || 0) < needed) return;
      pushed = true;
      loadAdsenseScript(adsense.client);
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {
        // AdSense not ready / blocked by an ad blocker: the box just stays empty
      }
    };

    push();
    if (pushed || typeof ResizeObserver === "undefined") return undefined;

    const observer = new ResizeObserver(push);
    observer.observe(ins);
    return () => observer.disconnect();
  }, [valid, fixed, adsense?.client, adsense?.slot, adsense?.width]);

  if (!valid) return null;

  const style = fixed
    ? { display: "inline-block", width: `${adsense.width}px`, height: `${adsense.height}px`, maxWidth: "100%" }
    : { display: "block" };

  return (
    <div className={`w-full overflow-hidden ${fixed ? "text-center" : ""} ${className}`}>
      <ins
        key={`${adsense.client}-${adsense.slot}`}
        ref={ref}
        className="adsbygoogle"
        style={style}
        data-ad-client={adsense.client}
        data-ad-slot={String(adsense.slot)}
        {...(!fixed && adsense.format ? { "data-ad-format": adsense.format } : {})}
        {...(adsense.layout ? { "data-ad-layout": adsense.layout } : {})}
        {...(adsense.layout_key ? { "data-ad-layout-key": adsense.layout_key } : {})}
        {...(!fixed && typeof adsense.full_width_responsive === "boolean"
          ? { "data-full-width-responsive": String(adsense.full_width_responsive) }
          : {})}
      />
    </div>
  );
}

/**
 * Admin preview of an AdSense ad: the saved values only (a real ad is never loaded in admin:
 * views there would count as invalid impressions).
 */
export function AdsensePlaceholder({ adsense, className = "" }) {
  if (!adsense) return null;

  return (
    <div className={`flex aspect-[9/16] w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3 text-center text-[11px] text-[#62748E] ${className}`}>
      <span className="text-sm font-bold text-[#283A86]">Google AdSense</span>
      <span className="break-all">{adsense.client}</span>
      <span>Slot {adsense.slot}</span>
      {adsense.width && adsense.height ? <span>{adsense.width} × {adsense.height} px</span> : <span>Responsive{adsense.format ? ` (${adsense.format})` : ""}</span>}
      <span className="mt-1">Google picks the ad on the live website.</span>
    </div>
  );
}

// Click link: "/web/plans" = page of this website (same tab), "https://..." = other website (new tab).
// Anything else (javascript:, //host ...) is ignored.
const clickTarget = (link) => {
  const value = typeof link === "string" ? link.trim() : "";

  if (/^\/(?!\/)/.test(value)) return { href: value, external: false };
  if (/^https?:\/\//i.test(value)) return { href: value, external: true };

  return null;
};

// Wraps the ad in its click link (when it has one)
function AdLink({ target, label, className = "", children }) {
  if (!target) return children;

  const props = target.external ? { target: "_blank", rel: "noopener noreferrer sponsored" } : {};

  return (
    <a href={target.href} aria-label={label} className={`block no-underline ${className}`} {...props}>
      {children}
    </a>
  );
}

/**
 * Main media of an ad (desktop, or every screen when there is no mobile image).
 */
function MainMedia({ ad, className = "", alt = "Advertisement", shape = "tall" }) {
  if (!ad) return null;

  const box = `block w-full overflow-hidden rounded-lg bg-black ${className}`;
  // Video embeds / link box: tall = side column, wide = page banner
  const aspect = shape === "wide" ? "aspect-video max-h-[420px]" : "aspect-[9/16]";
  // Google AdSense unit (sizes itself; Google decides where a click goes)
  if (ad.adsense) return <AdSenseUnit adsense={ad.adsense} className={className} />;

  const target = clickTarget(ad.link_url);
  const label = target ? `${alt} - open link` : undefined;

  if (ad.image) {
    return (
      <AdLink target={target} label={label}>
        <img
          src={ad.image}
          alt={alt}
          decoding="async"
          className={`block h-auto w-full rounded-lg ${shape === "wide" ? "max-h-[420px] object-contain" : "object-cover"} ${className}`}
        />
      </AdLink>
    );
  }

  const videoSrc = ad.video_file || (ad.video_url && isVideoFile(ad.video_url) ? ad.video_url : null);

  if (videoSrc) {
    return (
      <AdLink target={target} label={label}>
        <video
          src={videoSrc}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-label={alt}
          className={`${box} h-auto ${shape === "wide" ? "max-h-[420px] object-contain" : ""}`}
        />
      </AdLink>
    );
  }

  const embed = ad.video_url ? adEmbedUrl(ad.video_url) : null;

  if (embed) {
    return (
      <div className={`${box} relative ${aspect}`}>
        <iframe
          src={embed}
          title={alt}
          loading="lazy"
          allow="autoplay; encrypted-media; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          className="absolute inset-0 h-full w-full border-0"
        />
        {/* Clicks on an iframe never reach the page -> transparent link on top */}
        {target && <AdLink target={target} label={label} className="absolute inset-0 z-10 cursor-pointer" />}
      </div>
    );
  }

  if (ad.video_url) {
    // Not YouTube / Vimeo: click link if set, else the video itself
    const fallbackTarget = target || clickTarget(ad.video_url);

    return (
      <AdLink target={fallbackTarget} label={label || `${alt} - watch video`}>
        <span className={`${box} flex ${aspect} flex-col items-center justify-center gap-2 text-[12px] font-semibold text-white`}>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[var(--primary-color,#E87722)]">
            <FaPlay size={13} className="ml-0.5" />
          </span>
          {target ? "Learn more" : "Watch video"}
        </span>
      </AdLink>
    );
  }

  return null;
}

// lg breakpoint (1024px): below it = phones / tablets
const DESKTOP_QUERY = "(min-width: 1024px)";

/**
 * true (desktop) / false (phone, tablet) / null (not known yet: server render + first paint)
 */
function useIsDesktop() {
  const [desktop, setDesktop] = useState(null);

  useEffect(() => {
    const query = window.matchMedia(DESKTOP_QUERY);
    const update = () => setDesktop(query.matches);

    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return desktop;
}

/**
 * Ad has its own media for phones / tablets (mobile image, mobile video or mobile video link)
 */
// AdSense ads show on phones too (the same unit, it sizes itself to the screen)
export const hasMobileMedia = (ad) => Boolean(ad?.adsense || ad?.mobile_image || ad?.mobile_video_file || ad?.mobile_video_url);

/**
 * Phones / tablets media: mobile image, mobile video file or mobile video link (YouTube / Vimeo)
 */
function MobileMedia({ ad, className = "", alt = "Advertisement" }) {
  if (ad.adsense) return <AdSenseUnit adsense={ad.adsense} className={className} />;

  const target = clickTarget(ad.link_url);
  const label = target ? `${alt} - open link` : undefined;

  if (ad.mobile_image) {
    return (
      <AdLink target={target} label={label}>
        <img src={ad.mobile_image} alt={alt} decoding="async" className={`mx-auto block h-auto max-h-[220px] w-full rounded-lg object-contain ${className}`} />
      </AdLink>
    );
  }

  // Video file / video link: same player as desktop, wide shape (full width banner)
  const videoLink = ad.mobile_video_url || null;

  return (
    <MainMedia
      ad={{
        link_url: ad.link_url,
        video_file: ad.mobile_video_file || null,
        video_url: ad.mobile_video_file ? null : videoLink,
      }}
      className={className}
      alt={alt}
      shape="wide"
    />
  );
}

/**
 * One ad: image, uploaded video (autoplay, muted, loop) or video link (YouTube / Vimeo embed).
 * ad = { image, video_file, video_url, link_url, mobile_image, mobile_video_file, mobile_video_url }
 * link_url set     -> clicking the ad opens it.
 * mobile media set -> phones / tablets show that instead (the desktop video is not even loaded there).
 */
export default function AdMedia({ ad, className = "", alt = "Advertisement", shape = "tall" }) {
  const desktop = useIsDesktop();

  if (!ad) return null;
  if (!hasMobileMedia(ad)) return <MainMedia ad={ad} className={className} alt={alt} shape={shape} />;

  const mobile = <MobileMedia ad={ad} className={className} alt={alt} />;

  // Screen known -> only the one that shows (no hidden video downloading on phones)
  if (desktop === true) return <MainMedia ad={ad} className={className} alt={alt} shape={shape} />;
  if (desktop === false) return mobile;

  // First paint (server HTML): pick by CSS until the screen size is known
  // (no video yet: a mobile video waits for the screen size, so desktops never download it)
  return (
    <>
      <div className="lg:hidden">{ad.mobile_image ? mobile : null}</div>
      <div className="hidden lg:block">
        {/* AdSense waits for the screen size too (asked once, in the box that really shows) */}
        <MainMedia ad={{ ...ad, adsense: null, video_file: null, video_url: ad.image ? null : ad.video_url }} className={className} alt={alt} shape={shape} />
      </div>
    </>
  );
}
