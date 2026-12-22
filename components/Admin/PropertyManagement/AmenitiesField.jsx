"use client";

import React, { useState } from "react";
import { FiPlus, FiX } from "react-icons/fi";

// Common amenities shown as tick boxes (anything else can be added with "Add other")
export const COMMON_AMENITIES = [
    "Lift",
    "Power Backup",
    "Parking",
    "Visitor Parking",
    "24x7 Security",
    "CCTV",
    "Gated Community",
    "Intercom",
    "Gym",
    "Swimming Pool",
    "Club House",
    "Children Play Area",
    "Garden / Park",
    "Jogging Track",
    "Indoor Games",
    "Community Hall",
    "24x7 Water Supply",
    "Rain Water Harvesting",
    "Fire Safety",
    "Wi-Fi",
];

export const MAX_AMENITIES = 40;
export const MAX_AMENITY_LENGTH = 60;

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

// Saved value ("Gym" list, or { name } objects) -> clean list of names, no duplicates
export const amenitiesFromProperty = (value) => {
    const list = Array.isArray(value) ? value : [];
    const names = [];

    list.forEach((item) => {
        const name = String((item && typeof item === "object" ? item.name || item.title : item) ?? "").trim();
        if (name && !names.some((saved) => sameName(saved, name))) names.push(name);
    });

    return names;
};

// FormData: amenities[] for each name; empty list -> "amenities" empty, so an edit can clear them
export const appendAmenities = (formData, amenities) => {
    if (!amenities.length) {
        formData.append("amenities", "");
        return;
    }

    amenities.forEach((name) => formData.append("amenities[]", name));
};

/**
 * Amenities: tick boxes for common ones + "Add other" for custom ones.
 * value: ["Lift", "Gym", ...]  onChange(newList)
 */
export default function AmenitiesField({ value = [], onChange, labelClass = "", inputClass = "" }) {
    const [custom, setCustom] = useState("");
    const [error, setError] = useState("");

    const isSelected = (name) => value.some((item) => sameName(item, name));

    const toggle = (name) => {
        setError("");

        if (isSelected(name)) {
            onChange(value.filter((item) => !sameName(item, name)));
            return;
        }

        if (value.length >= MAX_AMENITIES) {
            setError(`Max ${MAX_AMENITIES} amenities.`);
            return;
        }

        onChange([...value, name]);
    };

    const addCustom = () => {
        const name = custom.replace(/\s+/g, " ").trim();

        if (!name) return;

        if (name.length > MAX_AMENITY_LENGTH) {
            setError(`Max ${MAX_AMENITY_LENGTH} characters.`);
            return;
        }

        if (isSelected(name)) {
            setError("Already added.");
            return;
        }

        if (value.length >= MAX_AMENITIES) {
            setError(`Max ${MAX_AMENITIES} amenities.`);
            return;
        }

        // Same as a common one (different case) -> use the common spelling
        const common = COMMON_AMENITIES.find((item) => sameName(item, name));
        onChange([...value, common || name]);
        setCustom("");
        setError("");
    };

    // Selected names that are not in the common list (custom / older saved ones)
    const customSelected = value.filter((item) => !COMMON_AMENITIES.some((common) => sameName(common, item)));

    return (
        <section>
            <h3 className="mb-2 border-b border-gray-100 pb-3 text-base font-bold text-[#001737]">
                Amenities
            </h3>

            <p className="mb-4 text-sm text-[#62748E]">
                Tick what this property has. Shown on the property page. Optional.
                {value.length > 0 && <span className="ml-1 font-semibold text-[#E87722]">({value.length} selected)</span>}
            </p>

            {/* Common amenities */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {COMMON_AMENITIES.map((name) => {
                    const checked = isSelected(name);

                    return (
                        <label
                            key={name}
                            className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition ${checked
                                ? "border-[#E87722] bg-orange-50 text-[#001737]"
                                : "border-gray-200 bg-white text-[#1A1F36] hover:border-[#E87722]/50"
                                }`}
                        >
                            <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggle(name)}
                                className="h-4 w-4 accent-[#E87722]"
                            />
                            {name}
                        </label>
                    );
                })}
            </div>

            {/* Custom amenities */}
            {customSelected.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                    {customSelected.map((name) => (
                        <span
                            key={name}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#E87722] bg-orange-50 py-1 pl-3 pr-1.5 text-sm text-[#001737]"
                        >
                            {name}
                            <button
                                type="button"
                                onClick={() => toggle(name)}
                                aria-label={`Remove ${name}`}
                                className="flex h-5 w-5 items-center justify-center rounded-full text-[#62748E] hover:bg-white hover:text-red-600"
                            >
                                <FiX size={13} />
                            </button>
                        </span>
                    ))}
                </div>
            )}

            {/* Add other */}
            <div className="mt-4 max-w-md">
                <label htmlFor="amenity_custom" className={labelClass}>
                    Add other amenity
                </label>
                <div className="flex gap-2">
                    <input
                        id="amenity_custom"
                        type="text"
                        value={custom}
                        maxLength={MAX_AMENITY_LENGTH}
                        onChange={(e) => {
                            setCustom(e.target.value);
                            if (error) setError("");
                        }}
                        onKeyDown={(e) => {
                            // Enter adds the amenity instead of submitting the property form
                            if (e.key === "Enter") {
                                e.preventDefault();
                                addCustom();
                            }
                        }}
                        placeholder="e.g. Sea View"
                        className={inputClass}
                    />
                    <button
                        type="button"
                        onClick={addCustom}
                        disabled={!custom.trim()}
                        className="mt-1.5 flex shrink-0 items-center gap-1 rounded-lg bg-[#001737] px-4 text-sm font-semibold text-white transition hover:bg-[#283A86] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <FiPlus size={15} />
                        Add
                    </button>
                </div>
                {error && <p className="mb-0 mt-1 text-xs text-red-600">{error}</p>}
            </div>
        </section>
    );
}
