"use client";

import {
    FaBolt, FaBuilding, FaCar, FaCheck, FaChild, FaConciergeBell, FaDumbbell, FaFire, FaShieldAlt,
    FaSwimmer, FaTree, FaWater, FaWifi, FaTint, FaBasketballBall, FaSnowflake, FaUsers,
} from "react-icons/fa";
import { MdElevator, MdOutlineChecklist } from "react-icons/md";

// Amenity name -> icon (anything else gets a check mark)
const ICONS = [
    [["lift", "elevator"], MdElevator],
    [["secur", "cctv", "guard", "gated"], FaShieldAlt],
    [["park", "garage"], FaCar],
    [["gym", "fitness"], FaDumbbell],
    [["pool", "swim"], FaSwimmer],
    [["garden", "lawn", "park area", "green"], FaTree],
    [["power", "backup", "generator", "electric"], FaBolt],
    [["club"], FaBuilding],
    [["child", "kid", "play area"], FaChild],
    [["concierge", "reception"], FaConciergeBell],
    [["sea", "lake", "river", "view"], FaWater],
    [["wifi", "internet"], FaWifi],
    [["water", "rain"], FaTint],
    [["fire"], FaFire],
    [["court", "sport", "tennis", "badminton", "basket"], FaBasketballBall],
    [["ac", "air condition"], FaSnowflake],
    [["community", "hall", "society"], FaUsers],
];

const amenityIcon = (name) => {
    const text = name.toLowerCase();
    const match = ICONS.find(([words]) =>
        words.some((word) => (word === "ac" ? /\bac\b/.test(text) : text.includes(word)))
    );

    return match ? match[1] : FaCheck;
};

// "Gym" or { name: "Gym" } -> "Gym"; empty / duplicate names dropped
const amenityNames = (amenities) => {
    const list = Array.isArray(amenities) ? amenities : [];
    const seen = new Set();

    return list
        .map((item) => String((item && typeof item === "object" ? item.name || item.title : item) ?? "").trim())
        .filter((name) => {
            const key = name.toLowerCase();
            if (!name || seen.has(key)) return false;
            seen.add(key);
            return true;
        });
};

// Property detail page: shown only when the property has amenities
export default function PropertyAmenities({ property }) {
    const names = amenityNames(property?.amenities);

    if (names.length === 0) {
        return null;
    }

    return (
        <section className="mt-8 border-t border-gray-100 pt-8">
            <div className="mb-4 flex items-center gap-2">
                <MdOutlineChecklist className="text-[var(--primary-color)]" size={20} aria-hidden="true" />
                <h2 className="mb-0 text-lg font-bold text-gray-900">Amenities</h2>
            </div>

            <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-4">
                {names.map((name) => {
                    const Icon = amenityIcon(name);

                    return (
                        <li
                            key={name}
                            className="flex items-center gap-3 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2.5"
                        >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[var(--primary-color)] shadow-sm">
                                <Icon size={15} aria-hidden="true" />
                            </span>
                            <span className="text-[14px] font-medium text-[var(--text-color1)]">{name}</span>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
