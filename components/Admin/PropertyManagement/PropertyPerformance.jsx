import React from "react";
import {
    FaBalanceScale,
    FaCalendarCheck,
    FaEnvelopeOpenText,
    FaEye,
    FaHeart,
    FaPhoneAlt,
} from "react-icons/fa";

const ITEMS = [
    { key: "viewers", label: "Viewed by", hint: "Logged-in customers", icon: FaEye },
    { key: "enquiries", label: "Enquiries", hint: "Enquire Now form", icon: FaEnvelopeOpenText },
    { key: "number_requests", label: "Number Requests", hint: "Get Number", icon: FaPhoneAlt },
    { key: "site_visits", label: "Site Visits", hint: "Booked, not cancelled", icon: FaCalendarCheck },
    { key: "wishlist", label: "In Wishlist", hint: "Saved right now", icon: FaHeart },
    { key: "compares", label: "In Compare", hint: "In compare lists now", icon: FaBalanceScale },
];

const number = (value) => Number(value || 0).toLocaleString("en-IN");

/**
 * Buyer response of one property
 * performance: data.performance of the admin property detail API
 */
export default function PropertyPerformance({ performance }) {
    const { recent_days: days = 30, last_activity_at: lastActivity } = performance;

    return (
        <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="grid grid-cols-2 gap-[12px] md:grid-cols-3">
                {ITEMS.map(({ key, label, hint, icon: Icon }) => {
                    const item = performance[key];
                    const total = item?.total;
                    const recent = item?.recent || 0;

                    return (
                        <div key={key} className="min-w-0 rounded-xl bg-[#F6F8FC] p-[16px]">
                            <p className="mb-0 flex items-center gap-2 text-sm font-medium text-[#283A86]">
                                <Icon size={14} className="shrink-0 text-[rgb(232,119,34)]" aria-hidden="true" />
                                {label}
                            </p>
                            <p className="mb-0 mt-2 text-2xl font-bold text-[#001737]">{number(total)}</p>
                            <p className="mb-0 mt-1 text-xs text-[#62748E]">{hint}</p>
                            {recent > 0 && (
                                <p className="mb-0 mt-1 text-xs font-semibold text-green-700">
                                    {number(recent)} in last {days} days
                                </p>
                            )}
                        </div>
                    );
                })}
            </div>

            <p className="mb-0 mt-[16px] text-sm text-[#62748E]">
                {performance.unique_buyers > 0 && (
                    <span className="mr-[16px] font-semibold text-[#001737]">
                        {number(performance.unique_buyers)} unique {performance.unique_buyers === 1 ? "buyer" : "buyers"} contacted
                    </span>
                )}
                {lastActivity
                    ? `Last activity: ${new Date(lastActivity).toLocaleString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                      })}`
                    : "No buyer activity on this property yet."}
            </p>
        </div>
    );
}
