"use client";

import React from "react";
import { Dropdown, DropdownItem, DropdownMenu, DropdownTrigger, Spinner } from "@heroui/react";
import { FiCheck, FiChevronDown } from "react-icons/fi";

// pill: status in the table, dot: colour in the menu
const STATUS_COLORS = {
    new: { pill: "border-blue-200 bg-blue-50 text-blue-700", dot: "bg-blue-500" },
    contacted: { pill: "border-amber-200 bg-amber-50 text-amber-800", dot: "bg-amber-500" },
    interested: { pill: "border-green-200 bg-green-50 text-green-700", dot: "bg-green-500" },
    closed: { pill: "border-gray-300 bg-gray-100 text-gray-700", dot: "bg-gray-500" },
    not_interested: { pill: "border-red-200 bg-red-50 text-red-700", dot: "bg-red-500" },
};
const OTHER = { pill: "border-gray-200 bg-gray-50 text-gray-700", dot: "bg-gray-400" };

export const STATUS_KEYS = Object.keys(STATUS_COLORS);

export const statusLabel = (status) => {
    const text = (status || "").replace(/_/g, " ");
    return text.charAt(0).toUpperCase() + text.slice(1);
};

const Dot = ({ status }) => (
    <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${(STATUS_COLORS[status] || OTHER).dot}`} />
);

const PILL = "inline-flex items-center gap-2 rounded-full border text-xs font-semibold";

// Read only status
export const StatusPill = ({ status }) => (
    <span className={`${PILL} px-3 py-1 ${(STATUS_COLORS[status] || OTHER).pill}`}>
        <Dot status={status} /> {statusLabel(status)}
    </span>
);

/**
 * Lead status dropdown (table, Lead Details, filter, "Change all status")
 *
 * value: chosen status, "" = none (placeholder is shown)
 * allLabel: adds a first option with value "" (filter)
 * className: button style; without it the button is a pill in the status colour
 */
export default function StatusMenu({ value, statuses, onChange, label, placeholder = "", allLabel = "", saving = false, disabled = false, className = "" }) {
    const options = [...(allLabel ? [{ key: "all", text: allLabel }] : []), ...statuses.map((key) => ({ key, text: statusLabel(key) }))];
    const selected = value || (allLabel ? "all" : "");

    return (
        <Dropdown placement="bottom-start" shouldBlockScroll={false} classNames={{ content: "min-w-[190px] rounded-xl border border-gray-100 p-1.5 shadow-xl" }}>
            <DropdownTrigger>
                <button
                    type="button"
                    disabled={disabled || saving}
                    aria-label={value ? `${label}: ${statusLabel(value)}` : label}
                    className={`group cursor-pointer outline-none transition focus-visible:ring-2 focus-visible:ring-orange-200 disabled:cursor-not-allowed disabled:opacity-60 ${
                        className
                            ? `flex items-center gap-2 ${className}`
                            : `${PILL} w-[148px] py-1.5 pl-3 pr-2.5 hover:shadow-md ${(STATUS_COLORS[value] || OTHER).pill}`
                    }`}
                >
                    {value && <Dot status={value} />}
                    <span className="flex-1 truncate text-left">{value ? statusLabel(value) : placeholder || allLabel}</span>
                    {saving ? (
                        <Spinner size="sm" classNames={{ wrapper: "h-3.5 w-3.5" }} />
                    ) : (
                        <FiChevronDown size={14} className="shrink-0 opacity-70 transition-transform group-aria-expanded:rotate-180" />
                    )}
                </button>
            </DropdownTrigger>

            <DropdownMenu aria-label={label} classNames={{ list: "!mb-0" }} items={options} onAction={(key) => onChange(key === "all" ? "" : String(key))}>
                {(option) => (
                    <DropdownItem
                        key={option.key}
                        textValue={option.text}
                        startContent={option.key === "all" ? null : <Dot status={option.key} />}
                        endContent={option.key === selected ? <FiCheck size={16} className="shrink-0 text-[#E87722]" /> : null}
                        className={`gap-2.5 rounded-lg px-3 py-2 text-[#1A1F36] data-[hover=true]:bg-orange-50 data-[hover=true]:text-[#1A1F36] ${
                            option.key === selected ? "bg-orange-50" : ""
                        }`}
                        classNames={{ title: `text-[13px] ${option.key === selected ? "font-semibold" : "font-medium"}` }}
                    >
                        {option.text}
                    </DropdownItem>
                )}
            </DropdownMenu>
        </Dropdown>
    );
}
