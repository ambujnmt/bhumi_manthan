"use client";

import React, { useState } from "react";
import { FiCheck, FiEye, FiEyeOff, FiRefreshCw, FiX } from "react-icons/fi";

/**
 * Strong password rules (same as the server, StaffController):
 * 8+ characters, upper case, lower case, number and special character.
 */
export const PASSWORD_RULES = [
    { key: "length", label: "At least 8 characters", test: (value) => value.length >= 8 },
    { key: "upper", label: "One capital letter (A-Z)", test: (value) => /[A-Z]/.test(value) },
    { key: "lower", label: "One small letter (a-z)", test: (value) => /[a-z]/.test(value) },
    { key: "number", label: "One number (0-9)", test: (value) => /\d/.test(value) },
    { key: "symbol", label: "One special character (! @ # $ ...)", test: (value) => /[^A-Za-z0-9]/.test(value) },
];

/** First rule the password misses (message), or "" when it is strong */
export const passwordIssue = (value = "") => {
    const missing = PASSWORD_RULES.find((rule) => !rule.test(value));
    return missing ? `Password needs: ${missing.label.toLowerCase()}.` : "";
};

// Random strong password: 12 characters with every kind of character
export const generateStrongPassword = (length = 12) => {
    const sets = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnpqrstuvwxyz", "23456789", "!@#$%&*?"];
    const all = sets.join("");
    const pick = (chars) => {
        const random = new Uint32Array(1);
        window.crypto.getRandomValues(random);
        return chars[random[0] % chars.length];
    };

    const chars = sets.map(pick);
    while (chars.length < length) chars.push(pick(all));

    // shuffle
    for (let i = chars.length - 1; i > 0; i -= 1) {
        const random = new Uint32Array(1);
        window.crypto.getRandomValues(random);
        const j = random[0] % (i + 1);
        [chars[i], chars[j]] = [chars[j], chars[i]];
    }

    return chars.join("");
};

const LEVELS = [
    { label: "Weak", bar: "bg-red-500", text: "text-red-600" },
    { label: "Weak", bar: "bg-red-500", text: "text-red-600" },
    { label: "Fair", bar: "bg-orange-500", text: "text-orange-600" },
    { label: "Good", bar: "bg-amber-500", text: "text-amber-600" },
    { label: "Almost", bar: "bg-lime-500", text: "text-lime-600" },
    { label: "Strong", bar: "bg-green-600", text: "text-green-700" },
];

/**
 * Password box with show / hide, "Generate" and the live rules checklist.
 * optional = edit form: blank keeps the old password (checklist shows only once typing starts).
 */
export default function StrongPasswordInput({ id, value = "", onChange, label = "Password", required = true, optional = false, placeholder, inputClass, labelClass }) {
    const [show, setShow] = useState(false);
    const passed = PASSWORD_RULES.filter((rule) => rule.test(value)).length;
    const level = LEVELS[passed];
    const showRules = !optional || value.length > 0;

    return (
        <div className="sm:col-span-2">
            <div className="flex items-center justify-between gap-2">
                <label htmlFor={id} className={labelClass}>
                    {label}
                    {required && <span className="ml-1 text-red-500">*</span>}
                </label>
                <button
                    type="button"
                    onClick={() => {
                        onChange(generateStrongPassword());
                        setShow(true);
                    }}
                    className="flex items-center gap-1 text-xs font-semibold text-[#E87722] hover:underline"
                >
                    <FiRefreshCw size={12} /> Generate strong password
                </button>
            </div>

            <div className="relative">
                <input
                    id={id}
                    name="password"
                    type={show ? "text" : "password"}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={placeholder || (optional ? "Leave blank to keep current" : "Enter a strong password")}
                    autoComplete="new-password"
                    maxLength={100}
                    className={`${inputClass} pr-10`}
                />
                <button
                    type="button"
                    onClick={() => setShow((prev) => !prev)}
                    aria-label={show ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 mt-0.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-[#62748E] hover:text-[#1A1F36]"
                >
                    {show ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                </button>
            </div>

            {showRules && (
                <div className="mt-2">
                    <div className="flex items-center gap-2">
                        <div className="flex flex-1 gap-1">
                            {PASSWORD_RULES.map((rule, index) => (
                                <span key={rule.key} className={`h-1.5 flex-1 rounded-full ${index < passed ? level.bar : "bg-gray-200"}`} />
                            ))}
                        </div>
                        {value && <span className={`w-14 text-right text-xs font-semibold ${level.text}`}>{level.label}</span>}
                    </div>
                    <ul className="mb-0 mt-2 grid grid-cols-1 gap-x-4 gap-y-1 pl-0 sm:grid-cols-2">
                        {PASSWORD_RULES.map((rule) => {
                            const ok = rule.test(value);
                            return (
                                <li key={rule.key} className={`flex items-center gap-1.5 text-xs ${ok ? "text-green-700" : "text-[#62748E]"}`}>
                                    {ok ? <FiCheck size={13} className="shrink-0" /> : <FiX size={13} className="shrink-0 text-[#94A3B8]" />}
                                    {rule.label}
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}
        </div>
    );
}
