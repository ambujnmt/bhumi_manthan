import { useState } from "react";
import NextLink from "next/link";
import { MdCompareArrows } from "react-icons/md";
import { FiCheck } from "react-icons/fi";
import { useCompare } from "../../context/CompareContext";

// Compact button (h-10, same height as the wishlist save button). Added -> "View List" link next to it.
export default function CompareButton({ propertyId, className = "" }) {
  const { ids, toggleCompare } = useCompare();
  const [saving, setSaving] = useState(false);
  const added = ids.includes(propertyId);

  const handleClick = async () => {
    setSaving(true);
    await toggleCompare(propertyId);
    setSaving(false);
  };

  return (
    <div className={`flex shrink-0 items-center gap-2 ${className}`}>
      {added && (
        <NextLink
          href="/web/compare"
          className="hidden whitespace-nowrap text-xs font-semibold text-[var(--primary-color)] underline sm:inline"
        >
          View List
        </NextLink>
      )}

      <button
        type="button"
        aria-pressed={added}
        disabled={saving}
        onClick={handleClick}
        title={added ? "Remove from Compare" : "Add to Compare"}
        className={`inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
          added
            ? "border-[var(--primary-color)] bg-[var(--primary-color)] text-white hover:bg-[var(--secondary-color)]"
            : "border-gray-200 bg-white text-[var(--primary-color)] hover:border-[var(--primary-color)] hover:bg-[#FFECD3]"
        }`}
      >
        {added ? <FiCheck size={16} aria-hidden="true" /> : <MdCompareArrows size={18} aria-hidden="true" />}
        <span>{added ? "Compared" : "Compare"}</span>
      </button>
    </div>
  );
}
