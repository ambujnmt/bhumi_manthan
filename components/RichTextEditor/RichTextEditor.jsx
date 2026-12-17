import React from "react";
import dynamic from "next/dynamic";
import "react-quill/dist/quill.snow.css";

// Quill uses window -> load only in browser
const ReactQuill = dynamic(() => import("react-quill"), { ssr: false });

const defaultModules = {
    toolbar: [
        [{ header: [1, 2, 3, 4, false] }],
        ["bold", "italic", "underline"],
        [{ list: "ordered" }, { list: "bullet" }],
        ["link"],
        ["clean"],
    ],
};

const hasHtml = (value) => /<\/?[a-z][\s\S]*>/i.test(value || "");

const escapeHtml = (text) =>
    text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Old plain-text value -> paragraphs, so line breaks are kept
export const toEditorHtml = (value) => {
    if (!value) return "";
    if (hasHtml(value)) return value;

    return value
        .split(/\n{2,}/)
        .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br>")}</p>`)
        .join("");
};

// Show saved description (HTML from editor or old plain text)
export function RichTextContent({ value, className = "", emptyText = "-" }) {
    if (!value || !String(value).replace(/<[^>]*>/g, "").trim()) {
        return <p className={className}>{emptyText}</p>;
    }

    return (
        <div className="ql-snow">
            <div
                className={`ql-editor !p-0 ${className}`}
                dangerouslySetInnerHTML={{ __html: toEditorHtml(value) }}
            />
        </div>
    );
}

const NORMAL_LINE = { header: false, blockquote: false, "code-block": false, align: false, direction: false };
const NO_LIST = { list: false, indent: false };

// Copied without a plain-text version (some apps): take the text out of the HTML
const htmlToText = (html) =>
    new DOMParser().parseFromString(
        html.replace(/<(style|script)[\s\S]*?<\/\1>/gi, "").replace(/<br[^>]*>|<\/(p|div|li|h[1-6]|tr)>/gi, "\n"),
        "text/html"
    ).body.textContent;

const normalText = (text) =>
    text
        .replace(/\r\n?/g, "\n")
        .replace(/\u00a0/g, " ")
        .replace(/[\u200b\ufeff]/g, "")
        // "Fancy font" letters (bold / italic Unicode) -> normal letters
        .replace(/[\u{1D400}-\u{1D7FF}]/gu, (letter) => letter.normalize("NFKC"))
        // Markdown (ChatGPT etc.): "## Title" -> "Title", "**bold**" -> "bold"
        .replace(/^[ \t]*#{1,6}[ \t]+/gm, "")
        .replace(/(\*\*|__)(?=\S)([^\n]*?\S)\1/g, "$2")
        .replace(/\n{3,}/g, "\n\n")
        .replace(/^\n+|\n+$/g, "");

// Paste only the text: no colours, fonts, sizes, headings or bold from Word / websites (line breaks stay).
// Not a Quill clipboard matcher: those also run on the saved value and would strip its formatting.
export const pasteAsPlainText = (event) => {
    // The link box of the toolbar pastes normally
    const editor = event.target.closest?.(".ql-editor");
    const quill = editor?.closest(".ql-container")?.__quill;
    if (!quill) return;

    event.preventDefault();
    event.stopPropagation();

    const data = event.clipboardData;
    const text = normalText(data.getData("text/plain") || htmlToText(data.getData("text/html")));
    if (!text) return;

    const { index, length } = quill.getSelection(true);
    const replacesAll = length >= quill.getLength() - 1;

    quill.updateContents(
        [
            ...(index ? [{ retain: index }] : []),
            { insert: text },
            ...(length ? [{ delete: length }] : []),
        ],
        "user"
    );

    // The line becomes normal text too (not a heading). A word pasted inside a list item keeps its bullet.
    const wholeText = replacesAll || text.includes("\n");
    quill.formatLine(index, text.length, wholeText ? { ...NORMAL_LINE, ...NO_LIST } : NORMAL_LINE, "user");

    quill.setSelection(index + text.length, 0, "user");
};

export default function RichTextEditor({
    value,
    onChange,
    placeholder = "Write here...",
    minHeight = 200,
    modules = defaultModules,
    plainPaste = false,
}) {
    return (
        <div
            className="[&_.ql-toolbar]:rounded-t-lg [&_.ql-container]:rounded-b-lg [&_.ql-container]:text-sm"
            style={{ "--editor-min-height": `${minHeight}px` }}
            onPasteCapture={plainPaste ? pasteAsPlainText : undefined}
        >
            <ReactQuill
                theme="snow"
                value={toEditorHtml(value)}
                onChange={(html) => {
                    // Empty editor gives "<p><br></p>" -> save as empty
                    const text = html.replace(/<[^>]*>/g, "").trim();
                    onChange(text ? html : "");
                }}
                modules={modules}
                placeholder={placeholder}
                className="[&_.ql-editor]:min-h-[var(--editor-min-height)]"
            />
        </div>
    );
}
