import { useEffect, useState } from "react";
import { FiX } from "react-icons/fi";

/**
 * Preview of a chosen (not yet uploaded) image file, with an optional remove button.
 * Used by the property add / edit forms (main image, More Images, floor plan ...).
 */
const FilePreview = ({ file, alt, className = "h-32", onRemove }) => {
    const [url, setUrl] = useState("");

    useEffect(() => {
        if (!file) {
            setUrl("");
            return;
        }

        const objectUrl = URL.createObjectURL(file);
        setUrl(objectUrl);

        return () => URL.revokeObjectURL(objectUrl);
    }, [file]);

    if (!url) return null;

    return (
        <div className="relative mt-1.5">
            <img
                src={url}
                alt={alt}
                className={`${className} w-full rounded-lg border border-gray-200 object-cover`}
            />

            {onRemove && (
                <button
                    type="button"
                    onClick={onRemove}
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-red-600"
                    aria-label={`Remove ${alt}`}
                    title={`Remove ${alt}`}
                >
                    <FiX size={14} />
                </button>
            )}
        </div>
    );
};

export default FilePreview;
