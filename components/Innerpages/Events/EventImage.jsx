import React, { useEffect, useRef } from "react";
import { EVENT_FALLBACK_IMAGE, onEventImageError } from "./eventUtils";

/**
 * Event <img> with a dummy image: no image, or the file is missing (404).
 * The page HTML comes from the server, so an image can fail before React loads
 * (onError never fires): on mount a broken image is swapped too.
 */
export default function EventImage({ src, alt = "", ...props }) {
    const ref = useRef(null);

    useEffect(() => {
        const img = ref.current;
        if (img && img.complete && img.naturalWidth === 0 && !img.src.endsWith(EVENT_FALLBACK_IMAGE)) {
            img.src = EVENT_FALLBACK_IMAGE;
        }
    }, [src]);

    // eslint-disable-next-line @next/next/no-img-element
    return <img ref={ref} src={src || EVENT_FALLBACK_IMAGE} alt={alt} onError={onEventImageError} {...props} />;
}
