"use client";

import { useEffect, useRef, useState } from "react";
import { FiChevronDown, FiChevronUp } from "react-icons/fi";
import { MdHomeWork } from "react-icons/md";

// Collapsed height (px) before "Read More"
const COLLAPSED_HEIGHT = 220;

// Only these tags are kept (sellers write descriptions: no scripts, styles, iframes, event attributes)
const ALLOWED_TAGS = new Set([
    "P", "BR", "H1", "H2", "H3", "H4", "H5", "H6", "UL", "OL", "LI",
    "STRONG", "B", "EM", "I", "U", "A", "BLOCKQUOTE", "SPAN", "DIV",
]);
// Dropped together with everything inside them
const DROP_TAGS = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "NOSCRIPT", "TEMPLATE", "SVG", "MATH", "FORM"]);

// Allow-list sanitizer (browser only). Unknown tags are unwrapped (text kept), all attributes removed
// except a safe http(s) / mailto / tel href on links.
const sanitizeHtml = (html) => {
    const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
    const root = doc.body.firstElementChild;

    const clean = (node) => {
        [...node.children].forEach((child) => {
            if (DROP_TAGS.has(child.tagName)) {
                child.remove();
                return;
            }

            clean(child);

            if (!ALLOWED_TAGS.has(child.tagName)) {
                child.replaceWith(...child.childNodes);
                return;
            }

            const href = child.tagName === "A" ? (child.getAttribute("href") || "").trim() : "";
            [...child.attributes].forEach((attr) => child.removeAttribute(attr.name));

            if (/^(https?:|mailto:|tel:)/i.test(href)) {
                child.setAttribute("href", href);
                child.setAttribute("target", "_blank");
                child.setAttribute("rel", "noopener noreferrer nofollow");
            }
        });
    };

    clean(root);
    return root.innerHTML.trim();
};

// Plain text (server render / before the browser cleans the HTML)
const plainText = (html) =>
    String(html || "")
        .replace(/<(br|\/p|\/h\d|\/li)[^>]*>/gi, " ")
        .replace(/<[^>]*>/g, "")
        .replace(/&nbsp;/gi, " ")
        .replace(/\s+/g, " ")
        .trim();

// Description: HTML from the editor, collapsed with "Read More" when long
function DescriptionText({ html }) {
    const [safeHtml, setSafeHtml] = useState(null);
    const [expanded, setExpanded] = useState(false);
    const [overflows, setOverflows] = useState(false);
    const boxRef = useRef(null);

    useEffect(() => {
        setSafeHtml(sanitizeHtml(html || ""));
        setExpanded(false);
    }, [html]);

    // Read More only when the text is taller than the collapsed box
    useEffect(() => {
        const box = boxRef.current;
        if (!box) return;

        const check = () => setOverflows(box.scrollHeight > COLLAPSED_HEIGHT + 24);
        check();

        const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(check) : null;
        observer?.observe(box);

        return () => observer?.disconnect();
    }, [safeHtml]);

    const collapsed = overflows && !expanded;

    return (
        <div>
            <div
                ref={boxRef}
                className="relative overflow-hidden"
                style={{ maxHeight: collapsed ? COLLAPSED_HEIGHT : "none" }}
            >
                {safeHtml !== null ? (
                    <div
                        className="break-words text-[14px] leading-relaxed text-[var(--text-color1)] sm:text-[15px]
                            [&_h1]:mb-2 [&_h1]:text-[18px] [&_h1]:font-bold [&_h1]:text-gray-900
                            [&_h2]:mb-2 [&_h2]:mt-4 [&_h2]:text-[16px] [&_h2]:font-bold [&_h2]:text-gray-900
                            [&_h3]:mb-2 [&_h3]:mt-3 [&_h3]:text-[15px] [&_h3]:font-semibold [&_h3]:text-gray-900
                            [&_h4]:mb-1 [&_h4]:mt-3 [&_h4]:font-semibold
                            [&_p]:mb-3 [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:pl-5
                            [&_li]:mb-1 [&_strong]:font-semibold [&_strong]:text-gray-900
                            [&_a]:text-[var(--primary-color)] [&_a]:underline"
                        dangerouslySetInnerHTML={{ __html: safeHtml }}
                    />
                ) : (
                    <p className="text-[14px] leading-relaxed text-[var(--text-color1)] sm:text-[15px]">{plainText(html)}</p>
                )}

                {/* Fade at the bottom while collapsed */}
                {collapsed && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white to-transparent" />
                )}
            </div>

            {overflows && (
                <button
                    type="button"
                    onClick={() => setExpanded((value) => !value)}
                    aria-expanded={expanded}
                    className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-[var(--primary-color)] hover:text-[var(--secondary-color)]"
                >
                    {expanded ? "Read Less" : "Read More"}
                    {expanded ? <FiChevronUp aria-hidden="true" /> : <FiChevronDown aria-hidden="true" />}
                </button>
            )}
        </div>
    );
}

// About this property: description (HTML) with Read More.
// Location / configuration / type / status are already shown above (badges, price card, details).
export default function PropertyDescription({ property }) {
    if (!property) return null;

    const hasDescription = plainText(property.description).length > 0;

    return (
        <section className="mt-8 border-t border-gray-100 pt-8">
            <div className="mb-3 flex items-center gap-2">
                <MdHomeWork className="text-[var(--primary-color)]" size={20} aria-hidden="true" />
                <h2 className="mb-0 text-lg font-bold text-gray-900">About this Property</h2>
            </div>

            {hasDescription ? (
                <DescriptionText html={property.description} />
            ) : (
                <p className="text-[14px] text-gray-500">
                    Description is not available for this property yet.
                </p>
            )}
        </section>
    );
}
